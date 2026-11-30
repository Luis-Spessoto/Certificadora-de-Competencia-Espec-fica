import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { gerarToken } from '../src/dominio/auth.js';
import { configTeste, criarAmbiente } from './helpers/api.js';

const ADMIN = 'admin@utfpr.edu.br';
const CHEFIA = 'chefia@utfpr.edu.br';
const DOCENTE = 'docente@utfpr.edu.br';

let amb: Awaited<ReturnType<typeof criarAmbiente>>;
before(async () => {
  amb = await criarAmbiente();
});

test('saúde da API é pública', async () => {
  assert.equal((await amb.chamar('GET', '/api/saude')).status, 200);
});

test('rotas protegidas exigem token válido', async () => {
  assert.equal((await amb.chamar('GET', '/api/indicadores')).status, 401);
  assert.equal((await amb.chamar('GET', '/api/indicadores', { token: 'lixo' })).status, 401);
  const expirado = gerarToken('1', configTeste.segredoJwt, -10);
  assert.equal((await amb.chamar('GET', '/api/indicadores', { token: expirado })).status, 401);
});

test('login: erro com senha errada e sucesso com a correta', async () => {
  const erro = await amb.chamar('POST', '/api/login', { corpo: { email: ADMIN, senha: 'errada' }, ip: '9.9.9.1' });
  assert.equal(erro.status, 401);
  assert.equal(erro.dados.erro, 'E-mail ou senha inválidos.');
  assert.equal((await amb.chamar('POST', '/api/login', { corpo: {}, ip: '9.9.9.1' })).status, 400);
  const ok = await amb.chamar('POST', '/api/login', { corpo: { email: ADMIN, senha: configTeste.senhaSeed } });
  assert.equal(ok.status, 200);
  assert.equal(ok.dados.usuario.perfil, 'comissao');
  assert.equal(ok.dados.usuario.cargo, 'Administrador / Comissão de Horários DACOM');
  assert.ok(ok.dados.usuario.permissoes.includes('usuarios'));
  assert.equal(ok.dados.usuario.senhaHash, undefined);
});

test('login: 10 senhas erradas bloqueiam o endereço por um tempo (429)', async () => {
  for (let i = 0; i < 10; i++) {
    await amb.chamar('POST', '/api/login', { corpo: { email: ADMIN, senha: 'errada' }, ip: '9.9.9.2' });
  }
  const r = await amb.chamar('POST', '/api/login', { corpo: { email: ADMIN, senha: configTeste.senhaSeed }, ip: '9.9.9.2' });
  assert.equal(r.status, 429);
});

test('registro valida nome completo, e-mail, senha e cargo', async () => {
  const base = { nome: 'Pessoa Teste', email: 'valida@teste.com', senha: 'senha-forte-123', cargo: 'docente' };
  const invalidos = [
    { ...base, nome: 'Pessoa' },
    { ...base, email: 'sem-arroba' },
    { ...base, senha: 'curta' },
    { ...base, cargo: 'administrador-supremo' },
    { ...base, cargo: 'admin' },
  ];
  for (const corpo of invalidos) {
    assert.equal((await amb.chamar('POST', '/api/registro', { corpo, ip: '9.9.9.3' })).status, 400, JSON.stringify(corpo));
  }
});

test('registro cria conta pendente e rejeita e-mail repetido', async () => {
  const corpo = { nome: 'Maria Souza Lima', email: 'maria@teste.com', senha: 'senha-forte-123', cargo: 'chefia' };
  const r = await amb.chamar('POST', '/api/registro', { corpo, ip: '9.9.9.4' });
  assert.equal(r.status, 201);
  assert.equal(r.dados.status, 'pendente');
  assert.equal((await amb.chamar('POST', '/api/registro', { corpo, ip: '9.9.9.4' })).status, 409);
});

test('registro: no máximo 5 cadastros por hora por endereço (429)', async () => {
  const ip = '9.9.9.5';
  for (let i = 0; i < 5; i++) {
    const r = await amb.chamar('POST', '/api/registro', {
      corpo: { nome: `Pessoa Numero${i}`, email: `limite${i}@teste.com`, senha: 'senha-forte-123', cargo: 'docente' },
      ip,
    });
    assert.equal(r.status, 201);
  }
  const sexto = await amb.chamar('POST', '/api/registro', {
    corpo: { nome: 'Pessoa Extra', email: 'limite-extra@teste.com', senha: 'senha-forte-123', cargo: 'docente' },
    ip,
  });
  assert.equal(sexto.status, 429);
});

test('fluxo de aprovação: pendente não entra, aprovada entra, recusada perde o acesso na hora', async () => {
  const { id, adm } = await amb.cadastrar('Paulo Rocha Neto', 'paulo@teste.com', 'chefia');

  const pendente = await amb.chamar('POST', '/api/login', { corpo: { email: 'paulo@teste.com', senha: 'senha-forte-123' }, ip: '9.9.9.6' });
  assert.equal(pendente.status, 403);
  assert.match(pendente.dados.erro, /aguardando aprovação/);
  const errada = await amb.chamar('POST', '/api/login', { corpo: { email: 'paulo@teste.com', senha: 'outra-senha' }, ip: '9.9.9.6' });
  assert.equal(errada.status, 401);

  const aprovado = await amb.chamar('PATCH', `/api/usuarios/${id}`, { token: adm, corpo: { status: 'ativo' } });
  assert.equal(aprovado.status, 200);
  const token = await amb.entrar('paulo@teste.com', 'senha-forte-123');
  assert.equal((await amb.chamar('GET', '/api/indicadores', { token })).status, 200);

  await amb.chamar('PATCH', `/api/usuarios/${id}`, { token: adm, corpo: { status: 'recusado' } });
  assert.equal((await amb.chamar('GET', '/api/indicadores', { token })).status, 401); // o token antigo deixou de valer
  const recusado = await amb.chamar('POST', '/api/login', { corpo: { email: 'paulo@teste.com', senha: 'senha-forte-123' }, ip: '9.9.9.6' });
  assert.equal(recusado.status, 403);
  assert.match(recusado.dados.erro, /recusado/);
});

test('cadastro de docente liga a conta ao registro pelo nome', async () => {
  const { id, adm } = await amb.cadastrar('fábio  nogueira reis', 'fabio@teste.com', 'docente');
  const { dados } = await amb.chamar('GET', '/api/usuarios', { token: adm });
  const linha = dados.usuarios.find((u: { id: string }) => u.id === id);
  assert.equal(linha.docenteNome, 'Fábio Nogueira Reis');
});

test('matriz de permissões por cargo', async () => {
  const esperado: Record<string, Record<string, number>> = {
    [ADMIN]: { '/api/indicadores': 200, '/api/docentes': 200, '/api/grade': 200, '/api/inconsistencias': 200, '/api/importacao/status': 200, '/api/usuarios': 200 },
    [CHEFIA]: { '/api/indicadores': 200, '/api/docentes': 200, '/api/grade': 200, '/api/inconsistencias': 200, '/api/importacao/status': 403, '/api/usuarios': 403 },
    [DOCENTE]: { '/api/indicadores': 403, '/api/docentes': 403, '/api/grade': 200, '/api/inconsistencias': 403, '/api/importacao/status': 403, '/api/usuarios': 403 },
  };
  for (const [email, rotas] of Object.entries(esperado)) {
    const token = await amb.entrar(email);
    for (const [rota, status] of Object.entries(rotas)) {
      assert.equal((await amb.chamar('GET', rota, { token })).status, status, `${email} -> ${rota}`);
    }
  }
  const relatorio = { corpo: { ano: 2026 } };
  assert.equal((await amb.chamar('POST', '/api/relatorios', { ...relatorio, token: await amb.entrar(ADMIN) })).status, 200);
  assert.equal((await amb.chamar('POST', '/api/relatorios', { ...relatorio, token: await amb.entrar(CHEFIA) })).status, 200);
  assert.equal((await amb.chamar('POST', '/api/relatorios', { ...relatorio, token: await amb.entrar(DOCENTE) })).status, 403);
});

test('todas as rotas protegidas declaram uma permissão (ou são de uso geral do logado)', () => {
  const geral = new Set(['/me', '/periodos', '/docentes/:id']); // controle feito dentro da rota
  for (const rota of amb.rotas) {
    if (rota.publica) continue;
    assert.ok(rota.permissao || geral.has(rota.caminho), `${rota.metodo} ${rota.caminho} sem permissão`);
  }
});

test('chefia e docente não importam nem alteram reduções, docentes ou usuários', async () => {
  for (const email of [CHEFIA, DOCENTE]) {
    const token = await amb.entrar(email);
    assert.equal((await amb.chamar('POST', '/api/importacao', { token, corpo: {} })).status, 403);
    assert.equal((await amb.chamar('POST', '/api/docentes/1/reducoes', { token, corpo: {} })).status, 403);
    assert.equal((await amb.chamar('DELETE', '/api/reducoes/1', { token })).status, 403);
    assert.equal((await amb.chamar('PATCH', '/api/docentes/1', { token, corpo: { ativo: false } })).status, 403);
    assert.equal((await amb.chamar('PATCH', '/api/usuarios/1', { token, corpo: { status: 'ativo' } })).status, 403);
  }
});

test('docente só consulta o próprio detalhe; chefia consulta qualquer um', async () => {
  const adm = await amb.entrar(ADMIN);
  const { dados } = await amb.chamar('GET', '/api/docentes', { token: adm });
  const karina = dados.docentes.find((d: { nome: string }) => d.nome.startsWith('Karina'));
  const outro = dados.docentes.find((d: { nome: string }) => d.nome.startsWith('Diego'));

  const tokenDocente = await amb.entrar(DOCENTE);
  assert.equal((await amb.chamar('GET', `/api/docentes/${karina.id}`, { token: tokenDocente })).status, 200);
  assert.equal((await amb.chamar('GET', `/api/docentes/${outro.id}`, { token: tokenDocente })).status, 403);
  assert.equal((await amb.chamar('GET', `/api/docentes/${outro.id}`, { token: await amb.entrar(CHEFIA) })).status, 200);

  // Docente sem vínculo com nenhum registro não vê detalhe de ninguém.
  const { id } = await amb.cadastrar('Pessoa Sem Vinculo', 'semvinculo@teste.com', 'docente');
  await amb.chamar('PATCH', `/api/usuarios/${id}`, { token: adm, corpo: { status: 'ativo' } });
  const tokenSem = await amb.entrar('semvinculo@teste.com', 'senha-forte-123');
  assert.equal((await amb.chamar('GET', `/api/docentes/${karina.id}`, { token: tokenSem })).status, 403);
});

test('trocar o cargo vale imediatamente, sem novo login', async () => {
  const { id, adm } = await amb.cadastrar('Cláudia Mendes Reis', 'claudia@teste.com', 'docente');
  await amb.chamar('PATCH', `/api/usuarios/${id}`, { token: adm, corpo: { status: 'ativo' } });
  const token = await amb.entrar('claudia@teste.com', 'senha-forte-123');
  assert.equal((await amb.chamar('GET', '/api/indicadores', { token })).status, 403);
  const trocado = await amb.chamar('PATCH', `/api/usuarios/${id}`, { token: adm, corpo: { perfil: 'chefia' } });
  assert.equal(trocado.dados.cargo, 'Chefia do DACOM');
  assert.equal((await amb.chamar('GET', '/api/indicadores', { token })).status, 200);
});

test('travas na gestão de usuários', async () => {
  const adm = await amb.entrar(ADMIN);
  const { dados } = await amb.chamar('GET', '/api/usuarios', { token: adm });
  const eu = dados.usuarios.find((u: { email: string }) => u.email === ADMIN);
  const patch = (corpo: unknown, id = eu.id) => amb.chamar('PATCH', `/api/usuarios/${id}`, { token: adm, corpo });
  assert.equal((await patch({ status: 'recusado' })).status, 400);
  assert.equal((await patch({ perfil: 'docente' })).status, 400);
  assert.equal((await patch({ status: 'qualquer' })).status, 400);
  assert.equal((await patch({ status: 'ativo' }, 'nao-existe')).status, 404);
  assert.equal((await patch({ status: 'ativo' }, 'id invalido!')).status, 400);
});

test('indicadores refletem os dados de exemplo', async () => {
  const { dados } = await amb.chamar('GET', '/api/indicadores', { token: await amb.entrar(CHEFIA) });
  assert.equal(dados.total, 11);
  assert.equal(dados.cadastrados, 12);
  assert.equal(dados.abaixo, 7);
  assert.equal(dados.inconsistencias, 10);
  assert.equal(dados.altas, 2);
  assert.equal(dados.minimoLdb, 9.6);
});

test('Comissão cria e remove redução e a meta acompanha', async () => {
  const token = await amb.entrar(ADMIN);
  const { dados: lista } = await amb.chamar('GET', '/api/docentes?busca=patr', { token });
  const id = lista.docentes[0].id;
  assert.equal(lista.docentes[0].meta, 9.6);

  const invalida = await amb.chamar('POST', `/api/docentes/${id}/reducoes`, { token, corpo: { tipo: 'x', aulas_reduzidas: 2 } });
  assert.equal(invalida.status, 400);
  const dataRuim = await amb.chamar('POST', `/api/docentes/${id}/reducoes`, { token, corpo: { tipo: 'outro', aulas_reduzidas: 2, inicio: '01/01/2026' } });
  assert.equal(dataRuim.status, 400);
  const criada = await amb.chamar('POST', `/api/docentes/${id}/reducoes`, { token, corpo: { tipo: 'cargo_gestao', aulas_reduzidas: 4 } });
  assert.equal(criada.status, 201);
  const depois = (await amb.chamar('GET', `/api/docentes/${id}`, { token })).dados;
  assert.equal(depois.meta, 5.6);
  assert.equal(depois.situacao, 'Cargo de gestão');
  assert.equal((await amb.chamar('DELETE', `/api/reducoes/${criada.dados.id}`, { token })).status, 204);
  assert.equal((await amb.chamar('GET', `/api/docentes/${id}`, { token })).dados.meta, 9.6);
  assert.equal((await amb.chamar('DELETE', `/api/reducoes/${criada.dados.id}`, { token })).status, 404);
});

test('detalhe do docente traz grade e reduções', async () => {
  const token = await amb.entrar(CHEFIA);
  const { dados: lista } = await amb.chamar('GET', '/api/docentes?busca=diego', { token });
  assert.equal(lista.docentes.length, 1);
  const { dados } = await amb.chamar('GET', `/api/docentes/${lista.docentes[0].id}`, { token });
  assert.equal(dados.meta, 5.6);
  assert.equal(dados.reducoes[0].tipo, 'pos_graduacao');
  assert.equal(dados.reducoes[0].rotulo, 'Pós-graduação');
  assert.equal(dados.grade.length, 2);
  assert.equal((await amb.chamar('GET', '/api/docentes/9999', { token })).status, 404);
});

test('importação com planilha inválida devolve 422 com detalhes', async () => {
  const token = await amb.entrar(ADMIN);
  const { status, dados } = await amb.chamar('POST', '/api/importacao', { token, corpo: { csv: 'a,b\n1,2' } });
  assert.equal(status, 422);
  assert.match(dados.erro, /Colunas obrigatórias ausentes/);
  assert.equal((await amb.chamar('GET', '/api/importacao/status', { token })).dados.ultima.status, 'erro');
});

test('relatório e grade respondem; rota inexistente dá 404', async () => {
  const token = await amb.entrar(ADMIN);
  const rel = await amb.chamar('POST', '/api/relatorios', { token, corpo: { ano: 2026 } });
  assert.equal(rel.dados.resumo.total, 11);
  assert.equal(rel.dados.periodo, 'Média anual de 2026');
  const sem1 = await amb.chamar('POST', '/api/relatorios', { token, corpo: { ano: 2026, semestre: 1 } });
  assert.equal(sem1.dados.periodo, '1º semestre de 2026');
  assert.equal((await amb.chamar('GET', '/api/grade', { token })).dados.aulas.length, 37);
  assert.equal((await amb.chamar('GET', '/api/nao-existe', { token })).status, 404);
});
