// Importação dos horários a partir da planilha (CSV do Google Sheets ou arquivo local).
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { ErroImportacao, interpretarCsv, type RegistroPlanilha } from '../dominio/planilha.js';
import type { Repositorio } from '../repositorios/Repositorio.js';
import type { Config, NovaTurma } from '../tipos.js';
import { recalcularInconsistencias } from './inconsistencias.js';

// Junta as linhas da planilha (uma por bloco de aulas) em turmas, cada uma com suas aulas.
function agruparEmTurmas(registros: RegistroPlanilha[], idsPorNome: Map<string, string>): NovaTurma[] {
  const mapa = new Map<string, NovaTurma>();
  for (const r of registros) {
    const chave = `${r.ano}|${r.semestre}|${r.codigo}|${r.turma}`;
    let turma = mapa.get(chave);
    if (!turma) {
      turma = {
        disciplinaCodigo: r.codigo,
        disciplinaNome: r.disciplina,
        codigoTurma: r.turma,
        ano: r.ano,
        semestre: r.semestre,
        docenteIds: [],
        aulas: [],
      };
      mapa.set(chave, turma);
    }
    turma.aulas.push({ dia: r.dia, horaInicio: r.inicio, horaFim: r.fim, qtdAulas: r.aulas, sala: r.sala });
    for (const nome of r.docentes) {
      const id = idsPorNome.get(nome);
      if (id && !turma.docenteIds.includes(id)) turma.docenteIds.push(id);
    }
  }
  return [...mapa.values()];
}

async function lerFonte(config: Config): Promise<string> {
  if (config.planilhaCsvUrl) {
    try {
      const resposta = await fetch(config.planilhaCsvUrl, { signal: AbortSignal.timeout(15000) });
      if (!resposta.ok) {
        throw new ErroImportacao(
          `Não foi possível baixar a planilha (HTTP ${resposta.status}). Confira se ela está compartilhada por link.`,
        );
      }
      return await resposta.text();
    } catch (erro) {
      if (erro instanceof ErroImportacao) throw erro;
      throw new ErroImportacao('Falha de rede ao baixar a planilha do Google Drive.');
    }
  }
  try {
    return await readFile(config.planilhaCsvArquivo, 'utf8');
  } catch {
    throw new ErroImportacao(`Arquivo da planilha não encontrado: ${config.planilhaCsvArquivo}`);
  }
}

export interface ResultadoImportacao {
  id: string;
  status: 'sucesso';
  fonte: string;
  registros: number;
  turmas: number;
  docentes: number;
  salas: number;
  inconsistencias: number;
}

// Executa a importação completa e registra o resultado no histórico.
export async function executarImportacao(
  repo: Repositorio,
  config: Pick<Config, 'planilhaCsvUrl' | 'planilhaCsvArquivo'>,
  csvOpcional?: string,
): Promise<ResultadoImportacao> {
  const fonte = csvOpcional
    ? 'upload'
    : config.planilhaCsvUrl
      ? 'google_sheets_csv'
      : `arquivo:${basename(config.planilhaCsvArquivo)}`;
  const id = await repo.iniciarImportacao(fonte);
  try {
    const texto = csvOpcional ?? (await lerFonte(config as Config));
    const registros = interpretarCsv(texto);

    const nomes = [...new Set(registros.flatMap((r) => r.docentes))];
    const idsPorNome = await repo.garantirDocentes(nomes);
    const turmas = agruparEmTurmas(registros, idsPorNome);
    const periodos = [...new Set(registros.map((r) => `${r.ano}|${r.semestre}`))].map((p) => {
      const [ano, semestre] = p.split('|').map(Number);
      return { ano, semestre };
    });
    await repo.substituirTurmas(periodos, turmas);
    const inconsistencias = await recalcularInconsistencias(repo);

    await repo.finalizarImportacao(id, { status: 'sucesso', registrosLidos: registros.length });
    return {
      id,
      status: 'sucesso',
      fonte,
      registros: registros.length,
      turmas: turmas.length,
      docentes: nomes.length,
      salas: new Set(registros.map((r) => r.sala).filter(Boolean)).size,
      inconsistencias,
    };
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : 'Erro desconhecido na importação.';
    await repo.finalizarImportacao(id, { status: 'erro', mensagemErro: mensagem });
    throw erro;
  }
}
