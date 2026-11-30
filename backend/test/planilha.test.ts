import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lerCsv } from '../src/dominio/csv.js';
import { ErroImportacao, interpretarCsv } from '../src/dominio/planilha.js';

const CABECALHO = 'ano,semestre,codigo_disciplina,disciplina,turma,docentes,dia,hora_inicio,hora_fim,aulas,sala';

test('CSV: aceita ponto e vírgula, aspas e BOM', () => {
  const linhas = lerCsv('\uFEFFa;b;c\n1;"x;y";3\n');
  assert.deepEqual(linhas, [
    ['a', 'b', 'c'],
    ['1', 'x;y', '3'],
  ]);
});

test('planilha: interpreta docentes múltiplos e calcula aulas quando vazio', () => {
  const [r] = interpretarCsv(`${CABECALHO}\n2026,1,X1,Cálculo,T01,"Ana;Bia",Segunda,08:00,09:40,,B1`);
  assert.deepEqual(r.docentes, ['Ana', 'Bia']);
  assert.equal(r.dia, 'Seg');
  assert.equal(r.aulas, 2);
});

test('planilha: rejeita linhas com problemas e informa o número de cada uma', () => {
  const csv = `${CABECALHO}\n2026,3,X1,Cálculo,T01,Ana,Seg,08:00,09:40,2,B1\n2026,1,X1,Cálculo,T01,,Xyz,10:00,09:00,2,B1`;
  assert.throws(
    () => interpretarCsv(csv),
    (erro: unknown) =>
      erro instanceof ErroImportacao &&
      erro.detalhes.some((d) => d.startsWith('Linha 2')) &&
      erro.detalhes.some((d) => d.startsWith('Linha 3')),
  );
});

test('planilha: rejeita arquivo sem as colunas obrigatórias', () => {
  assert.throws(() => interpretarCsv('a,b\n1,2'), /Colunas obrigatórias ausentes/);
});

test('planilha: cabeçalho aceita acentos, maiúsculas e ordem diferente', () => {
  const csv = 'Sala,Docentes,DIA,Hora_Fim,Hora_Início,Turma,Disciplina,Código Disciplina,Semestre,Ano\nB1,Ana,qua,09:40,08:00,T1,Redes,R1,2,2026';
  const [r] = interpretarCsv(csv);
  assert.equal(r.dia, 'Qua');
  assert.equal(r.semestre, 2);
  assert.equal(r.aulas, 2);
  assert.equal(r.sala, 'B1');
});
