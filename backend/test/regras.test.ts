import assert from 'node:assert/strict';
import { test } from 'node:test';
import { conferirSenha, gerarHashSenha, gerarToken, verificarToken } from '../src/dominio/auth.js';
import {
  AULAS_LDB,
  aulasParaHoras,
  calcularCargaPorDocente,
  detectarConflitos,
  metaIndividual,
  normalizarDia,
  statusCarga,
  type AulaParaConflito,
} from '../src/dominio/regras.js';

test('8 horas semanais equivalem a 9,6 aulas de 50 minutos', () => {
  assert.equal(AULAS_LDB, 9.6);
  assert.equal(aulasParaHoras(9.6), 8);
});

test('meta individual = 9,6 menos as reduções', () => {
  assert.equal(metaIndividual([]), 9.6);
  assert.equal(metaIndividual([{ aulasReduzidas: 4 }]), 5.6);
  assert.equal(metaIndividual([{ aulasReduzidas: 4 }, { aulasReduzidas: 8 }]), 0);
});

test('status da carga compara com a meta individual', () => {
  assert.equal(statusCarga(4, 5.6), 'abaixo');
  assert.equal(statusCarga(9.6, 9.6), 'dentro');
  assert.equal(statusCarga(10, 9.6), 'dentro');
  assert.equal(statusCarga(4, 1.6), 'acima');
});

test('turma com 2 docentes divide as aulas igualmente', () => {
  const turmas = [
    { semestre: 1, aulasSemanais: 4, docenteIds: ['a', 'b'] },
    { semestre: 1, aulasSemanais: 2, docenteIds: ['a'] },
  ];
  const cargas = calcularCargaPorDocente(turmas, [1]);
  assert.equal(cargas.get('a'), 4); // 2 (metade de 4) + 2
  assert.equal(cargas.get('b'), 2);
});

test('média anual considera os semestres do ano', () => {
  const turmas = [
    { semestre: 1, aulasSemanais: 8, docenteIds: ['a'] },
    { semestre: 2, aulasSemanais: 4, docenteIds: ['a'] },
  ];
  assert.equal(calcularCargaPorDocente(turmas, [1, 2]).get('a'), 6);
  assert.equal(calcularCargaPorDocente(turmas, [2]).get('a'), 4);
});

const aula = (extra: Partial<AulaParaConflito>): AulaParaConflito => ({
  ano: 2026,
  semestre: 1,
  dia: 'Seg',
  inicio: '08:00',
  fim: '09:40',
  sala: 'B1',
  docenteIds: ['d1'],
  ...extra,
});

test('detecta conflito de docente e de sala quando os horários se sobrepõem', () => {
  const { docente, sala } = detectarConflitos([aula({}), aula({ inicio: '09:00', fim: '10:40' })]);
  assert.equal(docente.length, 1);
  assert.equal(sala.length, 1);
});

test('aulas coladas, em dias ou semestres diferentes não conflitam', () => {
  const base = aula({});
  const casos = [
    aula({ inicio: '09:40', fim: '11:20' }),
    aula({ dia: 'Ter', inicio: '09:00', fim: '10:40' }),
    aula({ semestre: 2, inicio: '09:00', fim: '10:40' }),
  ];
  for (const c of casos) {
    const { docente, sala } = detectarConflitos([base, c]);
    assert.equal(docente.length + sala.length, 0);
  }
});

test('normaliza nomes de dias da semana', () => {
  assert.equal(normalizarDia('Segunda-feira'), 'Seg');
  assert.equal(normalizarDia('sáb'), 'Sáb');
  assert.equal(normalizarDia('xyz'), null);
});

test('senha: hash confere só com a senha correta', () => {
  const hash = gerarHashSenha('abc123');
  assert.ok(conferirSenha('abc123', hash));
  assert.ok(!conferirSenha('outra', hash));
});

test('token: válido, adulterado e expirado', () => {
  const token = gerarToken('u1', 'segredo');
  assert.equal(verificarToken(token, 'segredo')?.sub, 'u1');
  assert.equal(verificarToken(token, 'outro-segredo'), null);
  assert.equal(verificarToken(`${token}x`, 'segredo'), null);
  assert.equal(verificarToken(gerarToken('u1', 'segredo', -10), 'segredo'), null);
});
