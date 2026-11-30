// Testes de CONTRATO: o mesmo conjunto de verificações vale para qualquer implementação
// do repositório (memória e MongoDB). Se passa nos dois, eles se comportam igual.
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { ErroRepositorio, type Repositorio } from '../src/repositorios/Repositorio.js';
import type { NovaTurma } from '../src/tipos.js';

const turma = (extra: Partial<NovaTurma> & { docenteIds: string[] }): NovaTurma => ({
  disciplinaCodigo: 'X1',
  disciplinaNome: 'Cálculo',
  codigoTurma: 'T01',
  ano: 2026,
  semestre: 1,
  aulas: [{ dia: 'Seg', horaInicio: '08:00', horaFim: '09:40', qtdAulas: 2, sala: 'B1' }],
  ...extra,
});

export function testarContrato(nome: string, criar: () => Promise<Repositorio>, opcoes: { skip?: string | false } = {}): void {
  describe(`Repositório (${nome})`, { skip: opcoes.skip || false }, () => {
    let repo: Repositorio;
    beforeEach(async () => {
      repo = await criar();
    });

    it('usuários: cria, busca, atualiza e não aceita e-mail repetido', async () => {
      const dados = { nome: 'Ana Teste', email: 'ana@x.com', senhaHash: 'h', perfil: 'docente', status: 'pendente', docenteId: null } as const;
      const u = await repo.criarUsuario(dados);
      assert.ok(u.id);
      assert.equal(u.status, 'pendente');
      assert.ok(!Number.isNaN(Date.parse(u.criadoEm)));
      await assert.rejects(() => repo.criarUsuario(dados), (e: unknown) => e instanceof ErroRepositorio && e.codigo === 'EMAIL_DUPLICADO');
      assert.equal((await repo.buscarUsuarioPorEmail('ana@x.com'))?.id, u.id);
      assert.equal((await repo.buscarUsuarioPorId(u.id))?.nome, 'Ana Teste');
      assert.equal(await repo.buscarUsuarioPorId('inexistente'), null);
      assert.equal(await repo.buscarUsuarioPorEmail('nao@existe.com'), null);
      const atualizado = await repo.atualizarUsuario(u.id, { status: 'ativo', perfil: 'chefia' });
      assert.equal(atualizado?.status, 'ativo');
      assert.equal(atualizado?.perfil, 'chefia');
      assert.equal((await repo.listarUsuarios()).length, 1);
      assert.equal(await repo.contarUsuarios(), 1);
      assert.equal(await repo.atualizarUsuario('inexistente', { status: 'ativo' }), null);
    });

    it('usuários: conta administradores ativos, exceto um', async () => {
      const novo = (email: string, status: 'ativo' | 'pendente') =>
        repo.criarUsuario({ nome: 'Adm Teste', email, senhaHash: 'h', perfil: 'comissao', status, docenteId: null });
      const a = await novo('a@x.com', 'ativo');
      await novo('b@x.com', 'ativo');
      await novo('c@x.com', 'pendente');
      assert.equal(await repo.contarAdministradoresAtivosExceto(a.id), 1);
    });

    it('docentes: garante sem duplicar, respeita "ativo" só na criação e ordena por nome', async () => {
      const primeiro = await repo.garantirDocentes(['Beto', 'Ana']);
      const segundo = await repo.garantirDocentes(['Ana', 'Beto']);
      assert.equal(primeiro.get('Ana'), segundo.get('Ana'));
      await repo.garantirDocentes(['Carla'], { ativo: false });
      await repo.garantirDocentes(['Carla'], { ativo: true }); // não altera quem já existe
      const lista = await repo.listarDocentes();
      assert.deepEqual(lista.map((d) => d.nome), ['Ana', 'Beto', 'Carla']);
      assert.equal(lista[2].ativo, false);
      assert.equal(lista[0].ativo, true);
      const ana = primeiro.get('Ana') as string;
      const atualizada = await repo.atualizarDocente(ana, { ativo: false, email: 'ana@x.com' });
      assert.equal(atualizada?.ativo, false);
      assert.equal(atualizada?.email, 'ana@x.com');
      assert.equal(await repo.buscarDocente('inexistente'), null);
      assert.equal(await repo.atualizarDocente('inexistente', { ativo: true }), null);
    });

    it('reduções: adiciona, lista dentro do docente e remove', async () => {
      const ids = await repo.garantirDocentes(['Ana']);
      const ana = ids.get('Ana') as string;
      const r = await repo.adicionarReducao(ana, { tipo: 'pos_graduacao', aulasReduzidas: 4, inicio: '2026-01-01', fim: null, observacao: 'PPG' });
      assert.ok(r?.id);
      const docente = await repo.buscarDocente(ana);
      assert.equal(docente?.reducoes.length, 1);
      assert.equal(docente?.reducoes[0].aulasReduzidas, 4);
      assert.equal(docente?.reducoes[0].inicio, '2026-01-01');
      assert.equal(docente?.reducoes[0].fim, null);
      assert.equal(await repo.removerReducao(r?.id as string), true);
      assert.equal(await repo.removerReducao(r?.id as string), false);
      assert.equal((await repo.buscarDocente(ana))?.reducoes.length, 0);
      assert.equal(await repo.adicionarReducao('inexistente', { tipo: 'outro', aulasReduzidas: 1, inicio: null, fim: null, observacao: null }), null);
    });

    it('turmas: substitui só os períodos informados e preserva docentes e aulas', async () => {
      const ids = await repo.garantirDocentes(['Ana', 'Bia']);
      const ana = ids.get('Ana') as string;
      const bia = ids.get('Bia') as string;
      await repo.substituirTurmas(
        [{ ano: 2026, semestre: 1 }, { ano: 2026, semestre: 2 }, { ano: 2025, semestre: 1 }],
        [turma({ docenteIds: [ana, bia] }), turma({ semestre: 2, docenteIds: [ana] }), turma({ ano: 2025, docenteIds: [bia] })],
      );
      assert.deepEqual(await repo.anosDisponiveis(), [2025, 2026]);
      assert.equal((await repo.listarTurmasDoAno(2026)).length, 2);

      await repo.substituirTurmas([{ ano: 2026, semestre: 1 }], [turma({ disciplinaNome: 'Cálculo II', docenteIds: [bia] })]);
      const doAno = await repo.listarTurmasDoAno(2026);
      assert.equal(doAno.length, 2);
      assert.equal(new Set(doAno.map((t) => t.id)).size, 2);
      const s1 = doAno.find((t) => t.semestre === 1);
      assert.equal(s1?.disciplinaNome, 'Cálculo II');
      assert.deepEqual(s1?.docenteIds, [bia]);
      assert.deepEqual(s1?.aulas[0], { dia: 'Seg', horaInicio: '08:00', horaFim: '09:40', qtdAulas: 2, sala: 'B1' });
      assert.equal((await repo.listarTurmasDoAno(2025)).length, 1);
      assert.equal((await repo.contagens()).turmas, 3);
    });

    it('inconsistências: substitui tudo, filtra por ano e mantém a ordem', async () => {
      const base = { semestre: null, docenteId: null, sala: null } as const;
      await repo.substituirInconsistencias([
        { tipo: 'conflito_sala', severidade: 'alta', descricao: 'um', ano: 2026, ...base },
        { tipo: 'carga_abaixo', severidade: 'media', descricao: 'dois', ano: 2026, ...base },
        { tipo: 'carga_acima', severidade: 'baixa', descricao: 'tres', ano: 2025, ...base },
      ]);
      assert.deepEqual((await repo.listarInconsistenciasDoAno(2026)).map((i) => i.descricao), ['um', 'dois']);
      assert.equal((await repo.listarInconsistenciasDoAno(2025)).length, 1);
      await repo.substituirInconsistencias([]);
      assert.equal((await repo.listarInconsistenciasDoAno(2026)).length, 0);
    });

    it('importações: registra, finaliza e lista a mais recente primeiro', async () => {
      const a = await repo.iniciarImportacao('arquivo:a.csv');
      await repo.finalizarImportacao(a, { status: 'sucesso', registrosLidos: 7 });
      const b = await repo.iniciarImportacao('upload');
      await repo.finalizarImportacao(b, { status: 'erro', mensagemErro: 'ruim' });
      const [recente, antiga] = await repo.listarImportacoes(5);
      assert.equal(recente.id, b);
      assert.equal(recente.status, 'erro');
      assert.equal(recente.mensagemErro, 'ruim');
      assert.equal(antiga.registrosLidos, 7);
      assert.ok(antiga.finalizadaEm);
      assert.equal((await repo.listarImportacoes(1)).length, 1);
    });
  });
}
