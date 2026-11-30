// Middlewares do Express: autenticação, permissão por cargo e tratamento de erros.
import type { ErrorRequestHandler, NextFunction, Request, RequestHandler, Response } from 'express';
import { verificarToken } from '../dominio/auth.js';
import { montarUsuario, pode } from '../dominio/permissoes.js';
import { ErroImportacao } from '../dominio/planilha.js';
import type { Repositorio } from '../repositorios/Repositorio.js';
import type { Permissao, UsuarioPublico } from '../tipos.js';
import { HttpError } from './erros.js';
import { Resposta, type Rota } from './tipos.js';

// Acrescenta "usuario" ao objeto de requisição do Express.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      usuario?: UsuarioPublico;
    }
  }
}

// Confere o token e recarrega o usuário do banco: se a conta foi recusada ou mudou de cargo,
// o efeito é imediato (não dependemos de dados antigos guardados no token).
export function autenticar(repo: Repositorio, segredo: string): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const cabecalho = req.headers.authorization ?? '';
      const token = cabecalho.startsWith('Bearer ') ? cabecalho.slice(7) : '';
      const dados = verificarToken(token, segredo);
      const usuario = dados ? await repo.buscarUsuarioPorId(dados.sub) : null;
      if (!usuario || usuario.status !== 'ativo') {
        throw new HttpError(401, 'Sessão inválida ou expirada. Faça login novamente.');
      }
      req.usuario = montarUsuario(usuario);
      next();
    } catch (erro) {
      next(erro);
    }
  };
}

// Exige que o cargo do usuário tenha a permissão indicada; senão, responde 403.
export function exigir(permissao: Permissao): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.usuario || !pode(req.usuario.perfil, permissao)) {
      next(new HttpError(403, 'Você não tem permissão para esta ação.'));
      return;
    }
    next();
  };
}

// Último middleware: transforma qualquer erro em uma resposta JSON.
export const tratarErros: ErrorRequestHandler = (erro, _req, res, _next) => {
  if (erro instanceof HttpError) {
    res.status(erro.status).json({ erro: erro.message });
    return;
  }
  if (erro instanceof ErroImportacao) {
    res.status(422).json({ erro: erro.message, detalhes: erro.detalhes });
    return;
  }
  // Erros do leitor de JSON do Express
  const tipo = (erro as { type?: string } | null)?.type;
  if (tipo === 'entity.parse.failed') {
    res.status(400).json({ erro: 'Corpo da requisição não é um JSON válido.' });
    return;
  }
  if (tipo === 'entity.too.large') {
    res.status(413).json({ erro: 'Requisição grande demais.' });
    return;
  }
  console.error('Erro inesperado:', erro);
  res.status(500).json({ erro: 'Erro interno do servidor.' });
};

export interface EntradaRota {
  params: Record<string, string>;
  query: Record<string, string>;
  body: unknown;
  usuario: UsuarioPublico | undefined;
  ip: string;
}

// Chama a função da rota e padroniza o resultado em { status, corpo }.
export async function executarRota(rota: Rota, entrada: EntradaRota): Promise<{ status: number; corpo: unknown }> {
  const resultado = await rota.handler({
    params: entrada.params,
    query: entrada.query,
    corpo: entrada.body ?? {},
    usuario: entrada.usuario,
    ip: entrada.ip,
  });
  if (resultado instanceof Resposta) return { status: resultado.status, corpo: resultado.dados };
  return { status: 200, corpo: resultado ?? {} };
}

// O Express entrega a query como string, lista ou objeto; aqui fica sempre texto simples.
export function normalizarQuery(query: Record<string, unknown>): Record<string, string> {
  const saida: Record<string, string> = {};
  for (const [chave, valor] of Object.entries(query)) {
    saida[chave] = Array.isArray(valor) ? String(valor[0] ?? '') : String(valor ?? '');
  }
  return saida;
}
