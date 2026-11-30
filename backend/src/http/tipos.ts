import type { Repositorio } from '../repositorios/Repositorio.js';
import type { Config, Permissao, UsuarioPublico } from '../tipos.js';

// Para devolver um status diferente de 200 (ex.: 201 Criado, 204 Sem conteúdo).
export class Resposta {
  status: number;
  dados: unknown;
  constructor(status: number, dados: unknown = null) {
    this.status = status;
    this.dados = dados;
  }
}

// O que cada rota recebe: tudo que ela precisa da requisição, sem depender do Express.
export interface Contexto {
  params: Record<string, string>;
  query: Record<string, string>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  corpo: any;
  usuario: UsuarioPublico | undefined;
  ip: string;
}

export type MetodoHttp = 'get' | 'post' | 'patch' | 'delete';

export interface Rota {
  metodo: MetodoHttp;
  caminho: string;
  /** Rota pública: não exige login. */
  publica?: boolean;
  /** Permissão que o cargo do usuário precisa ter (veja dominio/permissoes.ts). */
  permissao?: Permissao;
  handler: (ctx: Contexto) => Promise<unknown>;
}

export interface Dependencias {
  repo: Repositorio;
  config: Config;
}
