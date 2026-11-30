import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MemoriaRepositorio } from '../src/repositorios/MemoriaRepositorio.js';
import { calcularDocentes, resolverPeriodo } from '../src/servicos/consultas.js';
import { executarImportacao } from '../src/servicos/importacao.js';

const CABECALHO = 'ano,semestre,codigo_disciplina,disciplina,turma,docentes,dia,hora_inicio,hora_fim,aulas,sala';
const config = { planilhaCsvUrl: '', planilhaCsvArquivo: '/nao/existe.csv' };

test('importar duas vezes não duplica turmas, docentes nem aulas', async () => {
  const repo = new MemoriaRepositorio();
  const csv = `${CABECALHO}\n2026,1,X1,Cálculo,T01,"Ana;Bia",Seg,08:00,09:40,2,B1\n2026,1,X1,Cálculo,T01,"Ana;Bia",Qua,08:00,09:40,2,B1`;
  const primeira = await executarImportacao(repo, config, csv);
  await executarImportacao(repo, config, csv);

  assert.equal(primeira.turmas, 1);
  assert.equal(primeira.docentes, 2);
  assert.deepEqual(await repo.contagens(), { docentes: 2, turmas: 1 });
  const turmas = await repo.listarTurmasDoAno(2026);
  assert.equal(turmas[0].aulas.length, 2);
  assert.equal((await repo.listarImportacoes(10)).length, 2);
});

test('turma com dois docentes divide a carga igualmente', async () => {
  const repo = new MemoriaRepositorio();
  await executarImportacao(
    repo,
    config,
    `${CABECALHO}\n2026,1,X1,Cálculo,T01,"Ana;Bia",Seg,08:00,09:40,2,B1\n2026,1,X2,Redes,T01,Ana,Ter,08:00,09:40,2,B2`,
  );
  const docentes = await calcularDocentes(repo, await resolverPeriodo(repo));
  const carga = (nome: string) => docentes.find((d) => d.nome === nome)?.cargaHoraria;
  assert.equal(carga('Ana'), 3); // 1 (metade de 2) + 2
  assert.equal(carga('Bia'), 1);
});

test('planilha com erro não grava nada e registra o erro no histórico', async () => {
  const repo = new MemoriaRepositorio();
  await assert.rejects(() => executarImportacao(repo, config, `${CABECALHO}\n2026,9,X1,Cálculo,T01,Ana,Seg,08:00,09:40,2,B1`));
  assert.deepEqual(await repo.contagens(), { docentes: 0, turmas: 0 });
  const [ultima] = await repo.listarImportacoes(1);
  assert.equal(ultima.status, 'erro');
  assert.match(ultima.mensagemErro ?? '', /problema/);
});

test('arquivo de planilha inexistente gera erro claro', async () => {
  const repo = new MemoriaRepositorio();
  await assert.rejects(() => executarImportacao(repo, config), /Arquivo da planilha não encontrado/);
  assert.equal((await repo.listarImportacoes(1))[0].status, 'erro');
});

test('importar um semestre não apaga os outros semestres do ano', async () => {
  const repo = new MemoriaRepositorio();
  await executarImportacao(repo, config, `${CABECALHO}\n2026,1,X1,Cálculo,T01,Ana,Seg,08:00,09:40,2,B1`);
  await executarImportacao(repo, config, `${CABECALHO}\n2026,2,X2,Redes,T01,Ana,Seg,08:00,09:40,4,B1`);
  assert.equal((await repo.listarTurmasDoAno(2026)).length, 2);
  // média anual da Ana = (2 + 4) / 2 semestres
  const [ana] = (await calcularDocentes(repo, await resolverPeriodo(repo))).filter((d) => d.nome === 'Ana');
  assert.equal(ana.cargaHoraria, 3);
});
