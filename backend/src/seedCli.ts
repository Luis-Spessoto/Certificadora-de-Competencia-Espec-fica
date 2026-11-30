// Recarrega os dados de exemplo no MongoDB:  npm run seed
import { config } from './config.js';
import { MongoRepositorio, conectarMongo, desconectarMongo } from './repositorios/MongoRepositorio.js';
import { popularDadosDeExemplo } from './servicos/seed.js';

await conectarMongo(config.mongoUri);
const resumo = await popularDadosDeExemplo(new MongoRepositorio(), config);
console.log('Dados de exemplo carregados:', resumo);
console.log('Usuários: admin@utfpr.edu.br (Comissão), chefia@utfpr.edu.br (Chefia) e docente@utfpr.edu.br (Docente)');
console.log(`Senha de desenvolvimento: ${config.senhaSeed}`);
await desconectarMongo();
