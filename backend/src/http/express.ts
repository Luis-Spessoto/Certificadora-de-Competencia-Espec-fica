// Liga a tabela de rotas (rotas.ts) ao Express: para cada rota, cria o caminho com os
// middlewares na ordem certa: autenticar -> exigir permissão -> executar a função da rota.
import express, { type NextFunction, type Request, type RequestHandler, type Response, type Router } from 'express';
import { autenticar, executarRota, exigir, normalizarQuery } from './middlewares.js';
import type { Dependencias, Rota } from './tipos.js';

export function montarRouter(rotas: Rota[], { repo, config }: Dependencias): Router {
  const router = express.Router();

  for (const rota of rotas) {
    const cadeia: RequestHandler[] = [];
    if (!rota.publica) cadeia.push(autenticar(repo, config.segredoJwt));
    if (rota.permissao) cadeia.push(exigir(rota.permissao));
    cadeia.push(async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { status, corpo } = await executarRota(rota, {
          params: req.params,
          query: normalizarQuery(req.query as Record<string, unknown>),
          body: req.body,
          usuario: req.usuario,
          ip: req.ip ?? 'desconhecido',
        });
        if (status === 204 || corpo === null) res.status(status).end();
        else res.status(status).json(corpo);
      } catch (erro) {
        next(erro);
      }
    });

    // router.get / post / patch / delete (o nome do método vem da tabela de rotas)
    const registrar = router[rota.metodo].bind(router) as unknown as (caminho: string, ...h: RequestHandler[]) => void;
    registrar(rota.caminho, ...cadeia);
  }
  return router;
}
