import { test } from 'node:test';
import { MemoriaRepositorio } from '../src/repositorios/MemoriaRepositorio.js';
import { testarContrato } from './contratoRepositorio.js';

// Sempre roda: implementação em memória.
testarContrato('memória', async () => new MemoriaRepositorio());

// Roda contra um MongoDB de verdade quando MONGODB_URI_TESTE estiver definida, por exemplo:
//   MONGODB_URI_TESTE=mongodb://127.0.0.1:27017/dacom_teste npm test
// (use um banco SÓ de teste: os dados dele são apagados a cada teste)
const uriTeste = process.env.MONGODB_URI_TESTE;
if (uriTeste) {
  const { MongoRepositorio, conectarMongo, desconectarMongo } = await import('../src/repositorios/MongoRepositorio.js');
  await conectarMongo(uriTeste);
  testarContrato('MongoDB', async () => {
    const repo = new MongoRepositorio();
    await repo.limpar();
    return repo;
  });
  test('MongoDB: encerra a conexão', async () => {
    await desconectarMongo();
  });
} else {
  test('contrato do MongoDB (pulado: defina MONGODB_URI_TESTE para rodar)', { skip: true }, () => {});
}
