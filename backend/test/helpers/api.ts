// Ambiente de teste da API: usa a MESMA tabela de rotas e os MESMOS middlewares do Express
// (autenticar, exigir, tratarErros, executarRota), mas com requisição/resposta simuladas
// e o repositório em memória. Assim as regras de acesso são testadas sem subir servidor nem banco.
import type { RequestHandler } from 'express';
import { config as configBase } from '../../src/config.js';
import { autenticar, executarRota, exigir, normalizarQuery, tratarErros } from '../../src/http/middlewares.js';
import { criarRotas } from '../../src/http/rotas.js';
import { MemoriaRepositorio } from '../../src/repositorios/MemoriaRepositorio.js';
import { popularDadosDeExemplo } from '../../src/servicos/seed.js';
import type { Config } from '../../src/tipos.js';

export const configTeste: Config = { ...configBase, segredoJwt: 'segredo-de-teste', senhaSeed: 'senha-de-teste' };

export interface Resp {
  status: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  dados: any;
}

function casar(padrao: string, caminho: string): Record<string, string> | null {
  const nomes: string[] = [];
  const regex = new RegExp(
    `^${padrao.replace(/:([a-zA-Z]+)/g, (_t, nome: string) => {
      nomes.push(nome);
      return '([^/]+)';
    })}$`,
  );
  const m = regex.exec(caminho);
  if (!m) return null;
  return Object.fromEntries(nomes.map((n, i) => [n, decodeURIComponent(m[i + 1])]));
}

export interface Opcoes {
  corpo?: unknown;
  token?: string;
  ip?: string;
}

export async function criarAmbiente(configExtra: Partial<Config> = {}) {
  const config: Config = { ...configTeste, ...configExtra };
  const repo = new MemoriaRepositorio();
  await popularDadosDeExemplo(repo, config);
  const rotas = criarRotas({ repo, config });
  let sequencia = 0;

  async function chamar(metodoHttp: string, caminho: string, opcoes: Opcoes = {}): Promise<Resp> {
    const url = new URL(caminho, 'http://teste');
    const metodo = metodoHttp.toLowerCase();
    const alvo = url.pathname.replace(/^\/api/, '');
    let rota = null;
    let params: Record<string, string> = {};
    for (const r of rotas) {
      if (r.metodo !== metodo) continue;
      const encontrados = casar(r.caminho, alvo);
      if (encontrados) {
        rota = r;
        params = encontrados;
        break;
      }
    }
    if (!rota) return { status: 404, dados: { erro: 'Rota não encontrada.' } };

    let saida: Resp = { status: 500, dados: null };
    const res = {
      codigo: 200,
      status(c: number) {
        this.codigo = c;
        return this;
      },
      json(b: unknown) {
        saida = { status: this.codigo, dados: b };
        return this;
      },
      end() {
        saida = { status: this.codigo, dados: null };
        return this;
      },
      setHeader() {},
    };
    const req = {
      headers: opcoes.token ? { authorization: `Bearer ${opcoes.token}` } : {},
      params,
      query: Object.fromEntries(url.searchParams),
      body: opcoes.corpo,
      ip: opcoes.ip ?? '127.0.0.1',
      method: metodoHttp,
      usuario: undefined,
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rodar = (mw: RequestHandler) =>
      new Promise<unknown>((resolver) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        Promise.resolve((mw as any)(req, res, (erro?: unknown) => resolver(erro))).catch(resolver);
      });

    const cadeia: RequestHandler[] = [];
    if (!rota.publica) cadeia.push(autenticar(repo, config.segredoJwt));
    if (rota.permissao) cadeia.push(exigir(rota.permissao));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tratar = (erro: unknown) => (tratarErros as any)(erro, req, res, () => {});
    for (const mw of cadeia) {
      const erro = await rodar(mw);
      if (erro) {
        tratar(erro);
        return saida;
      }
    }
    try {
      const { status, corpo } = await executarRota(rota, {
        params,
        query: normalizarQuery(req.query),
        body: req.body,
        usuario: (req as { usuario?: never }).usuario,
        ip: req.ip,
      });
      if (status === 204 || corpo === null) res.status(status).end();
      else res.status(status).json(corpo);
    } catch (erro) {
      tratar(erro);
    }
    return saida;
  }

  async function entrar(email: string, senha: string = config.senhaSeed): Promise<string> {
    const r = await chamar('POST', '/api/login', { corpo: { email, senha } });
    if (r.status !== 200) throw new Error(`Login de ${email} falhou: ${JSON.stringify(r.dados)}`);
    return r.dados.token as string;
  }

  // Cadastra uma conta nova (nasce pendente) e devolve o id e o token do administrador.
  async function cadastrar(nome: string, email: string, cargo: string, senha = 'senha-forte-123') {
    const r = await chamar('POST', '/api/registro', { corpo: { nome, email, senha, cargo }, ip: `10.0.0.${++sequencia}` });
    if (r.status !== 201) throw new Error(`Cadastro falhou: ${JSON.stringify(r.dados)}`);
    const adm = await entrar('admin@utfpr.edu.br');
    const lista = await chamar('GET', '/api/usuarios', { token: adm });
    const id = (lista.dados.usuarios as { id: string; email: string }[]).find((u) => u.email === email)?.id as string;
    return { id, adm };
  }

  return { repo, rotas, config, chamar, entrar, cadastrar };
}
