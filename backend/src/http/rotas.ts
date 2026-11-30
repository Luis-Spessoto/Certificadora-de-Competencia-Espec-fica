// Todos os endpoints da API, em uma tabela: método, caminho, permissão exigida e a função da rota.
// O Express registra cada linha desta tabela (veja express.ts); os testes usam a mesma tabela.
import { conferirSenha, gerarHashSenha, gerarToken } from '../dominio/auth.js';
import { CARGOS, ehPerfil, montarUsuario, pode } from '../dominio/permissoes.js';
import { AULAS_LDB } from '../dominio/regras.js';
import { ErroRepositorio } from '../repositorios/Repositorio.js';
import {
  ROTULO_REDUCAO,
  TIPOS_REDUCAO,
  calcularDocentes,
  detalheDocente,
  gradeGeral,
  indicadores,
  listarInconsistencias,
  relatorio,
  resolverPeriodo,
} from '../servicos/consultas.js';
import { recalcularInconsistencias } from '../servicos/inconsistencias.js';
import { executarImportacao } from '../servicos/importacao.js';
import type { Perfil, StatusUsuario, UsuarioDoc, UsuarioPublico } from '../tipos.js';
import { HttpError } from './erros.js';
import { Resposta, type Contexto, type Dependencias, type Rota } from './tipos.js';

const FORMATO_DATA = /^\d{4}(-\d{2}-\d{2})?$/;
const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FORMATO_ID = /^[A-Za-z0-9_-]{1,40}$/;
const STATUS_USUARIO: StatusUsuario[] = ['pendente', 'ativo', 'recusado'];

const semAcentos = (texto: string): string =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

function idDaRota(ctx: Contexto): string {
  const id = ctx.params.id ?? '';
  if (!FORMATO_ID.test(id)) throw new HttpError(400, 'Identificador inválido.');
  return id;
}

function usuarioDe(ctx: Contexto): UsuarioPublico {
  if (!ctx.usuario) throw new HttpError(401, 'Sessão inválida ou expirada. Faça login novamente.');
  return ctx.usuario;
}

function validarRegistro(corpo: Record<string, unknown> | undefined): { nome: string; email: string; senha: string; cargo: Perfil } {
  const nome = String(corpo?.nome ?? '').replace(/\s+/g, ' ').trim();
  if (nome.length < 5 || nome.length > 120 || nome.split(' ').length < 2) {
    throw new HttpError(400, 'Informe o nome completo (nome e sobrenome).');
  }
  const email = String(corpo?.email ?? '').trim().toLowerCase();
  if (!FORMATO_EMAIL.test(email) || email.length > 150) throw new HttpError(400, 'Informe um e-mail válido.');
  const senha = String(corpo?.senha ?? '');
  if (senha.length < 8 || senha.length > 128) throw new HttpError(400, 'A senha deve ter de 8 a 128 caracteres.');
  const cargo = corpo?.cargo;
  if (!ehPerfil(cargo)) throw new HttpError(400, 'Escolha um cargo válido.');
  return { nome, email, senha, cargo };
}

export function criarRotas({ repo, config }: Dependencias): Rota[] {
  // Limites simples por endereço (proteção contra força bruta e criação em massa de contas).
  const tentativasLogin = new Map<string, { falhas: number; ate: number }>();
  const registros = new Map<string, number[]>();
  const JANELA_MS = 15 * 60 * 1000;
  const MAX_FALHAS = 10;
  const JANELA_REGISTRO_MS = 60 * 60 * 1000;
  const MAX_REGISTROS = 5;

  const linhaDeUsuario = (u: UsuarioDoc, nomesDocentes: Map<string, string>) => ({
    id: u.id,
    nome: u.nome,
    email: u.email,
    perfil: u.perfil,
    status: u.status,
    docenteId: u.docenteId,
    docenteNome: u.docenteId ? (nomesDocentes.get(u.docenteId) ?? null) : null,
    criadoEm: u.criadoEm,
    cargo: CARGOS[u.perfil].rotulo,
  });

  return [
    { metodo: 'get', caminho: '/saude', publica: true, handler: async () => ({ status: 'ok' }) },

    // ----- Cadastro e login -----
    {
      metodo: 'post',
      caminho: '/registro',
      publica: true,
      handler: async ({ corpo, ip }) => {
        const recentes = (registros.get(ip) ?? []).filter((t) => t > Date.now() - JANELA_REGISTRO_MS);
        if (recentes.length >= MAX_REGISTROS) {
          throw new HttpError(429, 'Muitos cadastros em pouco tempo. Tente novamente mais tarde.');
        }
        const { nome, email, senha, cargo } = validarRegistro(corpo);
        if (await repo.buscarUsuarioPorEmail(email)) throw new HttpError(409, 'Este e-mail já está cadastrado.');

        // Docente: tenta ligar a conta ao registro de docente pelo nome (só se houver um único igual).
        let docenteId: string | null = null;
        if (cargo === 'docente') {
          const iguais = (await repo.listarDocentes()).filter((d) => semAcentos(d.nome) === semAcentos(nome));
          if (iguais.length === 1) docenteId = iguais[0].id;
        }
        try {
          await repo.criarUsuario({ nome, email, senhaHash: gerarHashSenha(senha), perfil: cargo, status: 'pendente', docenteId });
        } catch (erro) {
          if (erro instanceof ErroRepositorio) throw new HttpError(409, 'Este e-mail já está cadastrado.');
          throw erro;
        }
        registros.set(ip, [...recentes, Date.now()]);
        return new Resposta(201, {
          status: 'pendente',
          mensagem: 'Cadastro enviado! A Comissão de Horários vai analisar e liberar o seu acesso.',
        });
      },
    },
    {
      metodo: 'post',
      caminho: '/login',
      publica: true,
      handler: async ({ corpo, ip }) => {
        const registro = tentativasLogin.get(ip);
        if (registro && registro.ate > Date.now() && registro.falhas >= MAX_FALHAS) {
          throw new HttpError(429, 'Muitas tentativas de login. Aguarde alguns minutos.');
        }
        const email = String(corpo?.email ?? '').trim().toLowerCase();
        const senha = String(corpo?.senha ?? '');
        if (!email || !senha) throw new HttpError(400, 'Informe e-mail e senha.');

        const usuario = await repo.buscarUsuarioPorEmail(email);
        if (!usuario || !conferirSenha(senha, usuario.senhaHash)) {
          const atual = registro && registro.ate > Date.now() ? registro : { falhas: 0, ate: Date.now() + JANELA_MS };
          tentativasLogin.set(ip, { falhas: atual.falhas + 1, ate: atual.ate });
          throw new HttpError(401, 'E-mail ou senha inválidos.');
        }
        // Senha correta, mas a conta ainda não foi liberada (ou foi recusada).
        if (usuario.status === 'pendente') {
          throw new HttpError(403, 'Seu cadastro ainda está aguardando aprovação da Comissão de Horários.');
        }
        if (usuario.status === 'recusado') {
          throw new HttpError(403, 'Seu cadastro foi recusado. Procure a Comissão de Horários do DACOM.');
        }
        tentativasLogin.delete(ip);
        return { token: gerarToken(usuario.id, config.segredoJwt), usuario: montarUsuario(usuario) };
      },
    },
    { metodo: 'get', caminho: '/me', handler: async (ctx) => usuarioDe(ctx) },
    {
      metodo: 'get',
      caminho: '/periodos',
      handler: async () => ({ anos: await repo.anosDisponiveis(), padrao: (await resolverPeriodo(repo)).ano }),
    },

    // ----- Painel -----
    {
      metodo: 'get',
      caminho: '/indicadores',
      permissao: 'painel',
      handler: async ({ query }) => indicadores(repo, await resolverPeriodo(repo, query)),
    },

    // ----- Docentes -----
    {
      metodo: 'get',
      caminho: '/docentes',
      permissao: 'docentes',
      handler: async ({ query }) => {
        const periodo = await resolverPeriodo(repo, query);
        const busca = (query.busca ?? '').trim().toLowerCase();
        const incluirInativos = query.incluirInativos === '1';
        const docentes = (await calcularDocentes(repo, periodo))
          .filter((d) => incluirInativos || d.ativo)
          .filter((d) => !busca || d.nome.toLowerCase().includes(busca))
          .filter((d) => !query.status || d.status === query.status);
        return { periodo: { ano: periodo.ano, semestre: periodo.semestre }, docentes };
      },
    },
    {
      // Quem tem "docente_detalhe" vê qualquer docente; o docente só vê o próprio registro.
      metodo: 'get',
      caminho: '/docentes/:id',
      handler: async (ctx) => {
        const id = idDaRota(ctx);
        const usuario = usuarioDe(ctx);
        const proprio = pode(usuario.perfil, 'meu_horario') && usuario.docenteId === id;
        if (!pode(usuario.perfil, 'docente_detalhe') && !proprio) {
          throw new HttpError(403, 'Você só pode consultar a sua própria carga horária.');
        }
        const detalhe = await detalheDocente(repo, id, await resolverPeriodo(repo, ctx.query));
        if (!detalhe) throw new HttpError(404, 'Docente não encontrado.');
        return detalhe;
      },
    },
    {
      metodo: 'patch',
      caminho: '/docentes/:id',
      permissao: 'editar_docentes',
      handler: async (ctx) => {
        const id = idDaRota(ctx);
        const mudancas: { ativo?: boolean; email?: string | null } = {};
        if (typeof ctx.corpo?.ativo === 'boolean') mudancas.ativo = ctx.corpo.ativo;
        if (typeof ctx.corpo?.email === 'string') mudancas.email = ctx.corpo.email.trim() || null;
        if (!(await repo.atualizarDocente(id, mudancas))) throw new HttpError(404, 'Docente não encontrado.');
        await recalcularInconsistencias(repo);
        return detalheDocente(repo, id, await resolverPeriodo(repo));
      },
    },
    {
      metodo: 'post',
      caminho: '/docentes/:id/reducoes',
      permissao: 'editar_reducoes',
      handler: async (ctx) => {
        const id = idDaRota(ctx);
        const corpo = ctx.corpo ?? {};
        if (!TIPOS_REDUCAO.includes(corpo.tipo)) {
          throw new HttpError(400, `Tipo de redução inválido. Use: ${TIPOS_REDUCAO.join(', ')}.`);
        }
        const aulas = Number(corpo.aulas_reduzidas);
        if (!(aulas > 0) || aulas > AULAS_LDB) {
          throw new HttpError(400, `A redução deve ser maior que 0 e no máximo ${AULAS_LDB} aulas.`);
        }
        const inicio: string | null = corpo.inicio || null;
        const fim: string | null = corpo.fim || null;
        for (const data of [inicio, fim]) {
          if (data && !FORMATO_DATA.test(data)) throw new HttpError(400, 'Datas devem estar no formato AAAA ou AAAA-MM-DD.');
        }
        const criada = await repo.adicionarReducao(id, {
          tipo: corpo.tipo,
          aulasReduzidas: aulas,
          inicio,
          fim,
          observacao: corpo.observacao ? String(corpo.observacao) : null,
        });
        if (!criada) throw new HttpError(404, 'Docente não encontrado.');
        await recalcularInconsistencias(repo);
        return new Resposta(201, { id: criada.id });
      },
    },
    {
      metodo: 'delete',
      caminho: '/reducoes/:id',
      permissao: 'editar_reducoes',
      handler: async (ctx) => {
        if (!(await repo.removerReducao(idDaRota(ctx)))) throw new HttpError(404, 'Redução não encontrada.');
        await recalcularInconsistencias(repo);
        return new Resposta(204);
      },
    },

    // ----- Grade, inconsistências e relatórios -----
    {
      metodo: 'get',
      caminho: '/grade',
      permissao: 'grade',
      handler: async ({ query }) => {
        const periodo = await resolverPeriodo(repo, query);
        return { periodo: { ano: periodo.ano, semestre: periodo.semestre }, aulas: await gradeGeral(repo, periodo) };
      },
    },
    {
      metodo: 'get',
      caminho: '/inconsistencias',
      permissao: 'inconsistencias',
      handler: async ({ query }) => {
        const periodo = await resolverPeriodo(repo, query);
        return { ano: periodo.ano, inconsistencias: await listarInconsistencias(repo, periodo.ano) };
      },
    },
    {
      metodo: 'post',
      caminho: '/relatorios',
      permissao: 'relatorio',
      handler: async ({ corpo }) => relatorio(repo, await resolverPeriodo(repo, corpo ?? {})),
    },

    // ----- Importação da planilha -----
    {
      metodo: 'get',
      caminho: '/importacao/status',
      permissao: 'importacao',
      handler: async () => {
        const historico = await repo.listarImportacoes(5);
        const totais = await repo.contagens();
        return {
          ultima: historico[0] ?? null,
          historico,
          totalDocentes: totais.docentes,
          totalTurmas: totais.turmas,
          fonteConfigurada: config.planilhaCsvUrl ? 'Google Sheets (CSV publicado)' : 'Arquivo CSV local',
        };
      },
    },
    {
      metodo: 'post',
      caminho: '/importacao',
      permissao: 'importar',
      handler: async ({ corpo }) => {
        const csv = typeof corpo?.csv === 'string' && corpo.csv.trim() ? corpo.csv : undefined;
        return executarImportacao(repo, config, csv);
      },
    },

    // ----- Gestão de usuários (Comissão de Horários) -----
    {
      metodo: 'get',
      caminho: '/usuarios',
      permissao: 'usuarios',
      handler: async () => {
        const [usuarios, docentes] = await Promise.all([repo.listarUsuarios(), repo.listarDocentes()]);
        const nomes = new Map(docentes.map((d) => [d.id, d.nome]));
        const ordem: Record<StatusUsuario, number> = { pendente: 0, ativo: 1, recusado: 2 };
        usuarios.sort(
          (a, b) => ordem[a.status] - ordem[b.status] || b.criadoEm.localeCompare(a.criadoEm) || b.id.localeCompare(a.id),
        );
        return {
          usuarios: usuarios.map((u) => linhaDeUsuario(u, nomes)),
          docentes: docentes.map((d) => ({ id: d.id, nome: d.nome })),
        };
      },
    },
    {
      metodo: 'patch',
      caminho: '/usuarios/:id',
      permissao: 'usuarios',
      handler: async (ctx) => {
        const id = idDaRota(ctx);
        const quem = usuarioDe(ctx);
        const corpo = ctx.corpo ?? {};
        const alvo = await repo.buscarUsuarioPorId(id);
        if (!alvo) throw new HttpError(404, 'Usuário não encontrado.');

        const status: StatusUsuario = corpo.status ?? alvo.status;
        const perfil: Perfil = corpo.perfil ?? alvo.perfil;
        if (!STATUS_USUARIO.includes(status)) throw new HttpError(400, 'Status inválido.');
        if (!ehPerfil(perfil)) throw new HttpError(400, 'Cargo inválido.');

        let docenteId: string | null = Object.hasOwn(corpo, 'docenteId') ? (corpo.docenteId ?? null) : alvo.docenteId;
        if (perfil !== 'docente') docenteId = null;
        if (docenteId !== null) {
          docenteId = String(docenteId);
          if (!FORMATO_ID.test(docenteId) || !(await repo.buscarDocente(docenteId))) {
            throw new HttpError(400, 'Docente não encontrado.');
          }
        }

        // Trava de segurança: ninguém tira o próprio acesso e o sistema nunca fica sem administrador ativo.
        const deixaDeSerAdminAtivo =
          alvo.perfil === 'comissao' && alvo.status === 'ativo' && (perfil !== 'comissao' || status !== 'ativo');
        if (deixaDeSerAdminAtivo) {
          if (id === quem.id) throw new HttpError(400, 'Você não pode remover o seu próprio acesso de administrador.');
          if ((await repo.contarAdministradoresAtivosExceto(id)) === 0) {
            throw new HttpError(400, 'O sistema precisa de pelo menos um administrador ativo.');
          }
        }

        const atualizado = await repo.atualizarUsuario(id, { status, perfil, docenteId });
        if (!atualizado) throw new HttpError(404, 'Usuário não encontrado.');
        const docentes = await repo.listarDocentes();
        return linhaDeUsuario(atualizado, new Map(docentes.map((d) => [d.id, d.nome])));
      },
    },
  ];
}
