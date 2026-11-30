// Servidor de TESTE (não é o servidor do projeto): serve a mesma lógica da API por node:http,
// com o repositório em memória. Útil para testar o front-end sem precisar de MongoDB:
//   PORT=3459 npx tsx test/helpers/servidorDeTeste.ts
import http from 'node:http';
import { criarAmbiente } from './api.js';

const porta = Number(process.env.PORT || 3459);
const amb = await criarAmbiente({ senhaSeed: 'dacom2026' }); // mesma senha das contas de exemplo

http
  .createServer((req, res) => {
    const partes: Buffer[] = [];
    req.on('data', (p: Buffer) => partes.push(p));
    req.on('end', async () => {
      const texto = Buffer.concat(partes).toString('utf8').trim();
      let corpo: unknown;
      try {
        corpo = texto ? JSON.parse(texto) : undefined;
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ erro: 'Corpo da requisição não é um JSON válido.' }));
        return;
      }
      const cab = req.headers.authorization ?? '';
      const token = cab.startsWith('Bearer ') ? cab.slice(7) : undefined;
      const r = await amb.chamar(req.method ?? 'GET', req.url ?? '/', { corpo, token, ip: req.socket.remoteAddress ?? 'x' });
      if (r.dados === null) {
        res.writeHead(r.status);
        res.end();
      } else {
        res.writeHead(r.status, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(r.dados));
      }
    });
  })
  .listen(porta, () => console.log(`Servidor de teste em http://localhost:${porta}`));
