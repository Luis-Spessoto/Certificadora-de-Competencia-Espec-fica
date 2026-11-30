// Leitura e validação da planilha de horários (CSV).
//
// Colunas esperadas (a ordem não importa; acentos e maiúsculas são ignorados):
//   ano, semestre, codigo_disciplina, disciplina, turma, docentes,
//   dia, hora_inicio, hora_fim, aulas (opcional), sala (opcional)
// Vários docentes na mesma turma: separe os nomes com ";" ou "|".
import type { Dia } from '../tipos.js';
import { lerCsv } from './csv.js';
import { MINUTOS_POR_AULA, arredondar, normalizarDia, paraMinutos } from './regras.js';

export class ErroImportacao extends Error {
  detalhes: string[];
  constructor(mensagem: string, detalhes: string[] = []) {
    super(mensagem);
    this.name = 'ErroImportacao';
    this.detalhes = detalhes;
  }
}

export interface RegistroPlanilha {
  ano: number;
  semestre: number;
  codigo: string;
  disciplina: string;
  turma: string;
  docentes: string[];
  dia: Dia;
  inicio: string;
  fim: string;
  aulas: number;
  sala: string | null;
}

const OBRIGATORIAS = ['ano', 'semestre', 'codigo_disciplina', 'disciplina', 'turma', 'docentes', 'dia', 'hora_inicio', 'hora_fim'];

const normalizarCabecalho = (texto: string): string =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

function validarLinha(l: Record<string, string>): { problemas: string[]; registro: RegistroPlanilha | null } {
  const problemas: string[] = [];
  const ano = Number(l.ano);
  if (!Number.isInteger(ano) || ano < 2000 || ano > 2100) problemas.push(`ano inválido (${l.ano || 'vazio'})`);
  const semestre = Number(l.semestre);
  if (![1, 2].includes(semestre)) problemas.push(`semestre deve ser 1 ou 2 (${l.semestre || 'vazio'})`);
  if (!l.codigo_disciplina) problemas.push('código da disciplina vazio');
  if (!l.disciplina) problemas.push('nome da disciplina vazio');
  if (!l.turma) problemas.push('turma vazia');
  const docentes = (l.docentes ?? '')
    .split(/[|;]/)
    .map((n) => n.trim())
    .filter(Boolean);
  if (docentes.length === 0) problemas.push('nenhum docente informado');
  const dia = normalizarDia(l.dia ?? '');
  if (!dia) problemas.push(`dia da semana inválido (${l.dia || 'vazio'})`);

  let inicioMin: number | null = null;
  let fimMin: number | null = null;
  try {
    inicioMin = paraMinutos(l.hora_inicio ?? '');
    fimMin = paraMinutos(l.hora_fim ?? '');
    if (fimMin <= inicioMin) problemas.push('hora final deve ser maior que a inicial');
  } catch {
    problemas.push(`horário inválido (${l.hora_inicio || 'vazio'} - ${l.hora_fim || 'vazio'})`);
  }

  let aulas: number | null = null;
  if (l.aulas) {
    aulas = Number(String(l.aulas).replace(',', '.'));
    if (!(aulas > 0)) problemas.push(`quantidade de aulas inválida (${l.aulas})`);
  } else if (inicioMin !== null && fimMin !== null && fimMin > inicioMin) {
    aulas = arredondar((fimMin - inicioMin) / MINUTOS_POR_AULA);
  }

  if (problemas.length > 0 || dia === null || aulas === null) return { problemas, registro: null };
  return {
    problemas,
    registro: {
      ano,
      semestre,
      codigo: l.codigo_disciplina,
      disciplina: l.disciplina,
      turma: l.turma,
      docentes,
      dia,
      inicio: l.hora_inicio,
      fim: l.hora_fim,
      aulas,
      sala: l.sala || null,
    },
  };
}

// Converte o texto CSV em registros validados. Se houver qualquer erro, nada é importado.
export function interpretarCsv(texto: string): RegistroPlanilha[] {
  const linhas = lerCsv(texto);
  if (linhas.length < 2) throw new ErroImportacao('A planilha está vazia ou tem apenas o cabeçalho.');
  const nomes = linhas[0].map(normalizarCabecalho);
  const faltando = OBRIGATORIAS.filter((c) => !nomes.includes(c));
  if (faltando.length) {
    throw new ErroImportacao(`Colunas obrigatórias ausentes: ${faltando.join(', ')}.`, [
      `Colunas encontradas: ${nomes.join(', ')}`,
    ]);
  }
  const registros: RegistroPlanilha[] = [];
  const erros: string[] = [];
  linhas.slice(1).forEach((valores, i) => {
    const objeto = Object.fromEntries(nomes.map((n, k) => [n, (valores[k] ?? '').trim()]));
    const { problemas, registro } = validarLinha(objeto);
    if (registro) registros.push(registro);
    else problemas.forEach((p) => erros.push(`Linha ${i + 2}: ${p}`));
  });
  if (erros.length) {
    throw new ErroImportacao(`A planilha tem ${erros.length} problema(s). Nada foi importado.`, erros.slice(0, 20));
  }
  return registros;
}
