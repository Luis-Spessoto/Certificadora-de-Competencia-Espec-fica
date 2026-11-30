// Ponto de entrada do backend: conecta ao MongoDB e sobe o servidor Express.
import { criarApp } from './app.js';
import { config } from './config.js';
import { MongoRepositorio, conectarMongo } from './repositorios/MongoRepositorio.js';
import { popularDadosDeExemplo } from './servicos/seed.js';

try {
  await conectarMongo(config.mongoUri);
} catch (erro) {
  console.error(`Não foi possível conectar ao MongoDB em ${config.mongoUri}.`);
  console.error('Suba o banco com "docker compose up -d" (pasta backend) ou use o endereço do MongoDB Atlas em MONGODB_URI (arquivo .env).');
  console.error(erro instanceof Error ? erro.message : erro);
  process.exit(1);
}

const repo = new MongoRepositorio();

// Na primeira execução (banco vazio), carrega os dados de exemplo para facilitar o desenvolvimento.
if ((await repo.contarUsuarios()) === 0 && process.env.NODE_ENV !== 'production') {
  console.log('Banco vazio: carregando dados de exemplo...');
  await popularDadosDeExemplo(repo, config);
  console.log(`Usuário de teste: admin@utfpr.edu.br  |  senha: ${config.senhaSeed}`);
}

if (config.segredoJwt.startsWith('segredo-de-desenvolvimento')) {
  console.warn('Aviso: usando JWT_SECRET de desenvolvimento. Defina JWT_SECRET no arquivo .env antes de publicar.');
}

criarApp({ repo, config }).listen(config.porta, () => {
  console.log(`API do DACOM Horários rodando em http://localhost:${config.porta}`);
});
