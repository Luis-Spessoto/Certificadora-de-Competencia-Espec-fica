// Regras de negócio "puras": não usam banco nem HTTP.
// Por isso são fáceis de testar e de explicar.
import type { Dia, StatusCarga } from '../tipos.js';

export const MINUTOS_POR_AULA = 50;
export const HORAS_SEMANAIS_LDB = 8;
// 8 horas por semana equivalem a 9,6 aulas de 50 minutos (8 x 60 / 50).
export const AULAS_LDB = (HORAS_SEMANAIS_LDB * 60) / MINUTOS_POR_AULA;

export const DIAS: Dia[] = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const TOLERANCIA = 0.05; // evita erros de arredondamento nas comparações
const FATOR_ACIMA = 1.15; // "acima" = mais de 15% além da meta

export const arredondar = (n: number): number => Math.round(n * 10) / 10;
export const aulasParaHoras = (aulas: number): number => arredondar((aulas * MINUTOS_POR_AULA) / 60);
export const formatar = (n: number): string => Number(n).toFixed(1).replace('.', ',');

export function paraMinutos(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm).trim());
  if (!m) throw new Error(`Horário inválido: ${hhmm}`);
  return Number(m[1]) * 60 + Number(m[2]);
}

export function normalizarDia(texto: string): Dia | null {
  const base = String(texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .slice(0, 3);
  const mapa: Record<string, Dia> = { seg: 'Seg', ter: 'Ter', qua: 'Qua', qui: 'Qui', sex: 'Sex', sab: 'Sáb' };
  return mapa[base] ?? null;
}

// Meta individual = carga integral (9,6 aulas) menos as reduções do docente.
export function metaIndividual(reducoes: { aulasReduzidas: number }[]): number {
  const total = reducoes.reduce((soma, r) => soma + Number(r.aulasReduzidas || 0), 0);
  return arredondar(Math.max(0, AULAS_LDB - total));
}

// Compara a carga do docente com a sua meta.
export function statusCarga(carga: number, meta: number): StatusCarga {
  if (carga < meta - TOLERANCIA) return 'abaixo';
  if (carga > meta * FATOR_ACIMA + TOLERANCIA) return 'acima';
  return 'dentro';
}

export interface TurmaParaCarga {
  semestre: number;
  aulasSemanais: number;
  docenteIds: string[];
}

// Carga semanal de cada docente (em aulas).
// - Se a turma tem N docentes, cada um recebe 1/N das aulas da turma.
// - Com vários semestres, a carga é a média entre eles (média anual).
export function calcularCargaPorDocente(turmas: TurmaParaCarga[], semestres: number[]): Map<string, number> {
  const porDocente = new Map<string, Map<number, number>>();
  for (const turma of turmas) {
    if (!semestres.includes(turma.semestre) || turma.docenteIds.length === 0) continue;
    const parte = turma.aulasSemanais / turma.docenteIds.length;
    for (const id of turma.docenteIds) {
      const porSemestre = porDocente.get(id) ?? new Map<number, number>();
      porSemestre.set(turma.semestre, (porSemestre.get(turma.semestre) ?? 0) + parte);
      porDocente.set(id, porSemestre);
    }
  }
  const resultado = new Map<string, number>();
  const divisor = semestres.length || 1;
  for (const [id, porSemestre] of porDocente) {
    let soma = 0;
    for (const s of semestres) soma += porSemestre.get(s) ?? 0;
    resultado.set(id, soma / divisor);
  }
  return resultado;
}

export interface AulaParaConflito {
  ano: number;
  semestre: number;
  dia: string;
  inicio: string;
  fim: string;
  sala: string | null;
  docenteIds: string[];
}

// Procura conflitos: mesmo docente ou mesma sala em duas aulas que se sobrepõem
// no mesmo ano, semestre e dia. Aulas "coladas" (uma termina quando a outra começa) não conflitam.
export function detectarConflitos<T extends AulaParaConflito>(
  aulas: T[],
): { docente: { docenteId: string; a: T; b: T }[]; sala: { a: T; b: T }[] } {
  const docente: { docenteId: string; a: T; b: T }[] = [];
  const sala: { a: T; b: T }[] = [];
  for (let i = 0; i < aulas.length; i++) {
    for (let j = i + 1; j < aulas.length; j++) {
      const a = aulas[i];
      const b = aulas[j];
      if (a.ano !== b.ano || a.semestre !== b.semestre || a.dia !== b.dia) continue;
      const sobrepoe = paraMinutos(a.inicio) < paraMinutos(b.fim) && paraMinutos(b.inicio) < paraMinutos(a.fim);
      if (!sobrepoe) continue;
      if (a.sala && a.sala === b.sala) sala.push({ a, b });
      for (const id of a.docenteIds) {
        if (b.docenteIds.includes(id)) docente.push({ docenteId: id, a, b });
      }
    }
  }
  return { docente, sala };
}
