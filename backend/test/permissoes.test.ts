import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARGOS, PERMISSOES, montarUsuario, pode } from '../src/dominio/permissoes.js';

test('cada cargo tem rótulo e permissões; cargo desconhecido não pode nada', () => {
  for (const cargo of Object.keys(CARGOS)) assert.ok(PERMISSOES[cargo as keyof typeof PERMISSOES].length > 0, cargo);
  assert.equal(pode('inexistente', 'painel'), false);
});

test('só a Comissão gerencia usuários e importa; docente não vê o painel', () => {
  assert.ok(pode('comissao', 'usuarios') && pode('comissao', 'importar'));
  assert.ok(!pode('chefia', 'usuarios') && !pode('chefia', 'importar') && !pode('chefia', 'editar_reducoes'));
  assert.ok(pode('chefia', 'painel') && pode('chefia', 'relatorio'));
  assert.ok(!pode('docente', 'painel') && pode('docente', 'grade') && pode('docente', 'meu_horario'));
});

test('usuário enviado ao front-end não inclui a senha', () => {
  const u = montarUsuario({
    id: '1',
    nome: 'A B',
    email: 'a@b.com',
    perfil: 'chefia',
    senhaHash: 'segredo',
    status: 'ativo',
    docenteId: null,
    criadoEm: new Date().toISOString(),
  });
  assert.equal((u as unknown as Record<string, unknown>).senhaHash, undefined);
  assert.equal(u.cargo, 'Chefia do DACOM');
  assert.deepEqual(u.permissoes, PERMISSOES.chefia);
});
