// Consultas e montagem das respostas (indicadores, docentes, grade...).
// Os cálculos em si ficam em dominio/regras.ts; aqui só juntamos os dados do repositório com as regras.
import {
  AULAS_LDB,
  DIAS,
  arredondar,
  aulasParaHoras,
  calcularCargaPorDocente,
  metaIndividual,
  paraMinutos,
  statusCarga,
  type AulaParaConflito,
} from '../dominio/regras.js';
import type { Repositorio } from '../repositorios/Repositorio.js';
import type {
  Dia,
  DocenteDoc,
  InconsistenciaDoc,
  ReducaoDoc,
  StatusCarga,
  TipoReducao,
  TurmaDoc,
} from '../tipos.js';

export const ROTULO_REDUCAO: Record<TipoReducao, string> = {
  pos_graduacao: 'Pós-graduação',
  cargo_gestao: 'Cargo de gestão',
  outro: 'Outra redução',
};
export const TIPOS_REDUCAO = Object.keys(ROTULO_REDUCAO) as TipoReducao[];

// ---------- Período (ano e semestre) ----------
export interface Periodo {
  ano: number;
  semestre: number | null;
  semestres: number[];
  anos: number[];
  turmas: TurmaDoc[]; // turmas do ano (todos os semestres)
}

// Sem semestre informado, o período é a "média anual" (todos os semestres do ano).
export async function resolverPeriodo(
  repo: Repositorio,
  entrada: { ano?: unknown; semestre?: unknown } = {},
): Promise<Periodo> {
  const anos = await repo.anosDisponiveis();
  let ano = Number(entrada.ano);
  if (!Number.isInteger(ano) || !anos.includes(ano)) ano = anos.at(-1) ?? new Date().getFullYear();
  const turmas = await repo.listarTurmasDoAno(ano);
  const doAno = [...new Set(turmas.map((t) => t.semestre))].sort((a, b) => a - b);
  const s = ['1', '2'].includes(String(entrada.semestre)) ? Number(entrada.semestre) : null;
  return { ano, semestre: s, semestres: s ? [s] : doAno, anos, turmas };
}

// ---------- Aulas (grade) ----------
export interface AulaCompleta extends AulaParaConflito {
  id: string;
  qtd: number;
  turmaId: string;
  turma: string;
  disciplina: string;
  codigo: string;
  docenteNomes: string[];
}

export function montarAulas(turmas: TurmaDoc[], docentes: DocenteDoc[]): AulaCompleta[] {
  const nomes = new Map(docentes.map((d) => [d.id, d.nome]));
  const aulas: AulaCompleta[] = [];
  for (const t of turmas) {
    const pares = t.docenteIds
      .map((id) => ({ id, nome: nomes.get(id) ?? '(docente removido)' }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    t.aulas.forEach((a, i) => {
      aulas.push({
        id: `${t.id}:${i}`,
        dia: a.dia,
        inicio: a.horaInicio,
        fim: a.horaFim,
        qtd: a.qtdAulas,
        turmaId: t.id,
        ano: t.ano,
        semestre: t.semestre,
        turma: t.codigoTurma,
        disciplina: t.disciplinaNome,
        codigo: t.disciplinaCodigo,
        sala: a.sala,
        docenteIds: pares.map((p) => p.id),
        docenteNomes: pares.map((p) => p.nome),
      });
    });
  }
  return aulas.sort(
    (x, y) => DIAS.indexOf(x.dia as Dia) - DIAS.indexOf(y.dia as Dia) || paraMinutos(x.inicio) - paraMinutos(y.inicio),
  );
}

const linhaDaGrade = (a: AulaCompleta) => ({
  id: a.id,
  dia: a.dia,
  hora: `${a.inicio}-${a.fim}`,
  disciplina: a.disciplina,
  codigo: a.codigo,
  turma: a.turma,
  sala: a.sala ?? '—',
  aulas: a.qtd,
  semestre: a.semestre,
  docentes: a.docenteNomes,
  compartilhada: a.docenteIds.length > 1,
});

export async function gradeGeral(repo: Repositorio, periodo: Periodo) {
  const docentes = await repo.listarDocentes();
  return montarAulas(periodo.turmas, docentes)
    .filter((a) => periodo.semestres.includes(a.semestre))
    .map(linhaDaGrade);
}

export async function gradeDoDocente(repo: Repositorio, docenteId: string, periodo: Periodo) {
  const docentes = await repo.listarDocentes();
  return montarAulas(periodo.turmas, docentes)
    .filter((a) => periodo.semestres.includes(a.semestre) && a.docenteIds.includes(docenteId))
    .map(linhaDaGrade);
}

// ---------- Docentes ----------
const reducaoVale = (r: ReducaoDoc, ano: number): boolean =>
  (!r.inicio || Number(r.inicio.slice(0, 4)) <= ano) && (!r.fim || Number(r.fim.slice(0, 4)) >= ano);

export interface DocenteCalculado {
  id: string;
  nome: string;
  email: string | null;
  ativo: boolean;
  disciplinas: number;
  cargaHoraria: number;
  meta: number;
  reducaoTotal: number;
  situacao: string;
  status: StatusCarga;
}

export async function calcularDocentes(
  repo: Repositorio,
  periodo: Periodo,
  docentesJaCarregados?: DocenteDoc[],
): Promise<DocenteCalculado[]> {
  const docentes = docentesJaCarregados ?? (await repo.listarDocentes());
  const semestres = periodo.semestres.length ? periodo.semestres : [1];
  const cargas = calcularCargaPorDocente(
    periodo.turmas.map((t) => ({
      semestre: t.semestre,
      aulasSemanais: t.aulas.reduce((soma, a) => soma + a.qtdAulas, 0),
      docenteIds: t.docenteIds,
    })),
    semestres,
  );

  return docentes.map((d) => {
    const reducoes = d.reducoes.filter((r) => reducaoVale(r, periodo.ano));
    const meta = metaIndividual(reducoes);
    const carga = cargas.get(d.id) ?? 0;
    const disciplinas = new Set(
      periodo.turmas.filter((t) => semestres.includes(t.semestre) && t.docenteIds.includes(d.id)).map((t) => t.disciplinaCodigo),
    ).size;
    const tipos = [...new Set(reducoes.map((r) => r.tipo))];
    return {
      id: d.id,
      nome: d.nome,
      email: d.email,
      ativo: d.ativo,
      disciplinas,
      cargaHoraria: arredondar(carga),
      meta,
      reducaoTotal: arredondar(AULAS_LDB - meta),
      situacao: tipos.length ? tipos.map((t) => ROTULO_REDUCAO[t]).join(' + ') : 'Regular',
      status: statusCarga(carga, meta),
    };
  });
}

export async function detalheDocente(repo: Repositorio, id: string, periodo: Periodo) {
  const docentes = await repo.listarDocentes();
  const doc = docentes.find((d) => d.id === id);
  if (!doc) return null;
  const calculado = (await calcularDocentes(repo, periodo, docentes)).find((d) => d.id === id);
  if (!calculado) return null;
  return {
    ...calculado,
    periodo: { ano: periodo.ano, semestre: periodo.semestre },
    reducoes: doc.reducoes.map((r) => ({
      id: r.id,
      tipo: r.tipo,
      rotulo: ROTULO_REDUCAO[r.tipo],
      aulasReduzidas: r.aulasReduzidas,
      inicio: r.inicio,
      fim: r.fim,
      observacao: r.observacao,
    })),
    grade: await gradeDoDocente(repo, id, periodo),
  };
}

// ---------- Painel, inconsistências e relatório ----------
export async function indicadores(repo: Repositorio, periodo: Periodo) {
  const todos = await calcularDocentes(repo, periodo);
  const ativos = todos.filter((d) => d.ativo);
  const abaixo = ativos.filter((d) => d.status === 'abaixo').length;
  const soma = ativos.reduce((s, d) => s + d.cargaHoraria, 0);
  const media = ativos.length ? arredondar(soma / ativos.length) : 0;
  const inconsistencias = await repo.listarInconsistenciasDoAno(periodo.ano);

  return {
    periodo: { ano: periodo.ano, semestre: periodo.semestre },
    anosDisponiveis: periodo.anos,
    total: ativos.length,
    cadastrados: todos.length,
    media,
    mediaHoras: aulasParaHoras(media),
    minimoLdb: AULAS_LDB,
    abaixo,
    emConformidade: ativos.length - abaixo,
    inconsistencias: inconsistencias.length,
    altas: inconsistencias.filter((i) => i.severidade === 'alta').length,
    docentes: ativos,
  };
}

const TITULO_INCONSISTENCIA: Record<string, string> = {
  conflito_horario: 'Conflito de horário',
  conflito_sala: 'Conflito de sala',
  carga_abaixo: 'Carga horária abaixo da meta',
  carga_acima: 'Carga horária acima da meta',
};

const ORDEM_SEVERIDADE: Record<string, number> = { alta: 0, media: 1, baixa: 2 };

export async function listarInconsistencias(repo: Repositorio, ano: number) {
  const lista: InconsistenciaDoc[] = await repo.listarInconsistenciasDoAno(ano);
  // sort estável: dentro da mesma severidade, mantém a ordem de detecção
  return [...lista]
    .sort((a, b) => ORDEM_SEVERIDADE[a.severidade] - ORDEM_SEVERIDADE[b.severidade])
    .map((i) => ({
      id: i.id,
      tipo: i.tipo,
      severidade: i.severidade,
      descricao: i.descricao,
      ano: i.ano,
      semestre: i.semestre,
      docenteId: i.docenteId,
      sala: i.sala,
      detectadaEm: i.detectadaEm,
      titulo: TITULO_INCONSISTENCIA[i.tipo] ?? i.tipo,
    }));
}

export async function relatorio(repo: Repositorio, periodo: Periodo) {
  const docentes = (await calcularDocentes(repo, periodo)).filter((d) => d.ativo);
  const linhas = docentes.map((d) => ({
    id: d.id,
    nome: d.nome,
    situacao: d.situacao,
    media: d.cargaHoraria,
    mediaHoras: aulasParaHoras(d.cargaHoraria),
    minimo: d.meta,
    atende: d.status !== 'abaixo',
    status: d.status,
  }));
  const atendem = linhas.filter((l) => l.atende).length;
  const soma = linhas.reduce((s, l) => s + l.media, 0);
  return {
    periodo: periodo.semestre ? `${periodo.semestre}º semestre de ${periodo.ano}` : `Média anual de ${periodo.ano}`,
    ano: periodo.ano,
    semestre: periodo.semestre,
    minimoLdb: AULAS_LDB,
    linhas,
    resumo: {
      total: linhas.length,
      atendem,
      naoAtendem: linhas.length - atendem,
      mediaDepartamento: linhas.length ? arredondar(soma / linhas.length) : 0,
    },
  };
}
