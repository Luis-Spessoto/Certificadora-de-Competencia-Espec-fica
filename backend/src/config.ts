// Configurações do servidor. Os valores vêm do arquivo ".env" (se existir)
// ou de variáveis de ambiente; na falta delas, usamos padrões de desenvolvimento.
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Config } from './tipos.js';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');

try {
  process.loadEnvFile(join(RAIZ, '.env'));
} catch {
  // Sem arquivo .env: seguimos com os padrões abaixo.
}

export const config: Config = {
  raiz: RAIZ,
  porta: Number(process.env.PORT || 3000),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/dacom_horarios',
  segredoJwt: process.env.JWT_SECRET || 'segredo-de-desenvolvimento-troque-em-producao',
  origemFront: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  planilhaCsvUrl: process.env.GOOGLE_SHEET_CSV_URL || '',
  planilhaCsvArquivo: resolve(RAIZ, process.env.IMPORT_CSV_FILE || './data/exemplo_horarios.csv'),
  senhaSeed: process.env.SEED_SENHA || 'dacom2026',
};
