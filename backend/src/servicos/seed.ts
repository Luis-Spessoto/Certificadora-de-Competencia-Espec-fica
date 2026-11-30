// Popula o banco com usuários e dados de exemplo (fictícios) para desenvolvimento.
import { gerarHashSenha } from '../dominio/auth.js';
import type { Repositorio } from '../repositorios/Repositorio.js';
import type { Config, Perfil, TipoReducao } from '../tipos.js';
import { executarImportacao, type ResultadoImportacao } from './importacao.js';
import { recalcularInconsistencias } from './inconsistencias.js';

const REDUCOES_EXEMPLO: { docente: string; tipo: TipoReducao; aulas: number; observacao: string }[] = [
  { docente: 'Ana Paula Ribeiro', tipo: 'cargo_gestao', aulas: 8, observacao: 'Chefia de departamento (exemplo)' },
  { docente: 'Diego Fontana Alves', tipo: 'pos_graduacao', aulas: 4, observacao: 'Docente permanente do PPG (exemplo)' },
  { docente: 'João Vitor Mendes', tipo: 'pos_graduacao', aulas: 4, observacao: 'Docente permanente do PPG (exemplo)' },
  { docente: 'Bruno Carvalho Lima', tipo: 'pos_graduacao', aulas: 4, observacao: 'Docente permanente do PPG (exemplo)' },
  { docente: 'Eduarda Salles Prado', tipo: 'pos_graduacao', aulas: 4, observacao: 'Docente permanente do PPG (exemplo)' },
];

export async function popularDadosDeExemplo(
  repo: Repositorio,
  cfg: Pick<Config, 'senhaSeed' | 'planilhaCsvUrl' | 'planilhaCsvArquivo'>,
): Promise<ResultadoImportacao> {
  const senhaHash = gerarHashSenha(cfg.senhaSeed);
  const garantirUsuario = async (email: string, nome: string, perfil: Perfil, docenteId: string | null = null) => {
    if (!(await repo.buscarUsuarioPorEmail(email))) {
      await repo.criarUsuario({ nome, email, senhaHash, perfil, status: 'ativo', docenteId });
    }
  };

  await garantirUsuario('admin@utfpr.edu.br', 'Administrador DACOM', 'comissao');
  await garantirUsuario('chefia@utfpr.edu.br', 'Chefia DACOM', 'chefia');

  const resultado = await executarImportacao(repo, cfg);

  // Docente afastado (cadastrado, porém inativo): aparece em "cadastrados", não em "ativos".
  await repo.garantirDocentes(['Sérgio Almeida Costa'], { ativo: false });

  const docentes = new Map((await repo.listarDocentes()).map((d) => [d.nome, d]));

  // Conta de docente ligada ao registro de Karina (só vê a grade geral e a própria carga).
  await garantirUsuario('docente@utfpr.edu.br', 'Karina Lopes Teixeira', 'docente', docentes.get('Karina Lopes Teixeira')?.id ?? null);

  for (const r of REDUCOES_EXEMPLO) {
    const docente = docentes.get(r.docente);
    if (docente && docente.reducoes.length === 0) {
      await repo.adicionarReducao(docente.id, {
        tipo: r.tipo,
        aulasReduzidas: r.aulas,
        inicio: null,
        fim: null,
        observacao: r.observacao,
      });
    }
  }
  await recalcularInconsistencias(repo);
  return resultado;
}
