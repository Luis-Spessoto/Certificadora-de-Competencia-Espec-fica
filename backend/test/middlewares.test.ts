import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gerarToken } from '../src/dominio/auth.js';
import { ErroImportacao } from '../src/dominio/planilha.js';
import { HttpError } from '../src/http/erros.js';
import { autenticar, exigir, normalizarQuery, tratarErros } from '../src/http/middlewares.js';
import { MemoriaRepositorio } from '../src/repositorios/MemoriaRepositorio.js';

const SEGREDO = 'segredo-de-teste';

// Requisição e resposta de mentira, só com o que os middlewares usam.
const reqFalso = (authorization?: string) => ({ headers: authorization ? { authorization } : {}, usuario: undefined as unknown });
function resFalso() {
  const r = { codigo: 0, corpo: undefined as unknown, status(c: number) { this.codigo = c; return this; }, json(b: unknown) { this.corpo = b; return this; } };
  return r;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const executar = (mw: any, req: unknown) => new Promise<unknown>((ok) => { Promise.resolve(mw(req, resFalso(), (e?: unknown) => ok(e))); });

async function repoComUsuario(status: 'ativo' | 'pendente' | 'recusado') {
  const repo = new MemoriaRepositorio();
  const u = await repo.criarUsuario({ nome: 'A B', email: 'a@b.com', senhaHash: 'h', perfil: 'chefia', status, docenteId: null });
  return { repo, u };
}

test('autenticar: aceita token válido de conta ativa e preenche req.usuario', async () => {
  const { repo, u } = await repoComUsuario('ativo');
  const req = reqFalso(`Bearer ${gerarToken(u.id, SEGREDO)}`);
  assert.equal(await executar(autenticar(repo, SEGREDO), req), undefined);
  assert.equal((req.usuario as { perfil: string }).perfil, 'chefia');
});

test('autenticar: recusa sem token, token ruim, expirado e conta não ativa (401)', async () => {
  const { repo, u } = await repoComUsuario('pendente');
  const casos = [undefined, 'Bearer lixo', `Bearer ${gerarToken(u.id, SEGREDO, -5)}`, `Bearer ${gerarToken(u.id, SEGREDO)}`, `Bearer ${gerarToken('999', SEGREDO)}`];
  for (const cab of casos) {
    const erro = await executar(autenticar(repo, SEGREDO), reqFalso(cab));
    assert.ok(erro instanceof HttpError && erro.status === 401, String(cab));
  }
});

test('exigir: libera quem tem a permissão e bloqueia (403) quem não tem', async () => {
  const chefia = { usuario: { perfil: 'chefia' } };
  assert.equal(await executar(exigir('painel'), chefia), undefined);
  const erro = await executar(exigir('usuarios'), chefia);
  assert.ok(erro instanceof HttpError && erro.status === 403);
  assert.ok((await executar(exigir('painel'), {})) instanceof HttpError);
});

test('tratarErros: converte cada tipo de erro no status correto', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tratar = (erro: unknown) => { const res = resFalso(); (tratarErros as any)(erro, {}, res, () => {}); return res; };
  assert.equal(tratar(new HttpError(404, 'x')).codigo, 404);
  const imp = tratar(new ErroImportacao('ruim', ['linha 2']));
  assert.equal(imp.codigo, 422);
  assert.deepEqual((imp.corpo as { detalhes: string[] }).detalhes, ['linha 2']);
  assert.equal(tratar({ type: 'entity.parse.failed' }).codigo, 400);
  assert.equal(tratar({ type: 'entity.too.large' }).codigo, 413);
  const original = console.error;
  console.error = () => {};
  try {
    assert.equal(tratar(new Error('boom')).codigo, 500);
  } finally {
    console.error = original;
  }
});

test('normalizarQuery: deixa tudo como texto simples', () => {
  assert.deepEqual(normalizarQuery({ a: '1', b: ['x', 'y'], c: undefined }), { a: '1', b: 'x', c: '' });
});
