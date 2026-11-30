// Senhas e tokens, usando apenas o módulo "crypto" do Node.
import crypto from 'node:crypto';

// ---- Senhas: nunca guardamos a senha, só um "hash" (scrypt + sal aleatório) ----
export function gerarHashSenha(senha: string): string {
  const sal = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(senha, sal, 64).toString('hex');
  return `${sal}:${hash}`;
}

export function conferirSenha(senha: string, armazenado: string): boolean {
  const [sal, hash] = String(armazenado).split(':');
  if (!sal || !hash) return false;
  const calculado = crypto.scryptSync(senha, sal, 64);
  const esperado = Buffer.from(hash, 'hex');
  return esperado.length === calculado.length && crypto.timingSafeEqual(calculado, esperado);
}

// ---- Token no formato JWT (HS256): cabeçalho.corpo.assinatura ----
const emBase64 = (objeto: unknown): string => Buffer.from(JSON.stringify(objeto)).toString('base64url');

function assinar(texto: string, segredo: string): string {
  return crypto.createHmac('sha256', segredo).update(texto).digest('base64url');
}

export interface DadosToken {
  sub: string;
  iat: number;
  exp: number;
}

export function gerarToken(sub: string, segredo: string, validadeSegundos = 8 * 3600): string {
  const agora = Math.floor(Date.now() / 1000);
  const cabecalho = emBase64({ alg: 'HS256', typ: 'JWT' });
  const corpo = emBase64({ sub, iat: agora, exp: agora + validadeSegundos });
  return `${cabecalho}.${corpo}.${assinar(`${cabecalho}.${corpo}`, segredo)}`;
}

// Devolve os dados do token se ele for autêntico e não estiver expirado; senão, null.
export function verificarToken(token: string | undefined, segredo: string): DadosToken | null {
  const partes = String(token ?? '').split('.');
  if (partes.length !== 3) return null;
  const [cabecalho, corpo, assinatura] = partes;
  const esperada = Buffer.from(assinar(`${cabecalho}.${corpo}`, segredo));
  const recebida = Buffer.from(assinatura);
  if (esperada.length !== recebida.length || !crypto.timingSafeEqual(esperada, recebida)) return null;
  try {
    const dados = JSON.parse(Buffer.from(corpo, 'base64url').toString('utf8')) as Partial<DadosToken>;
    if (typeof dados.sub !== 'string' || typeof dados.exp !== 'number') return null;
    if (dados.exp < Math.floor(Date.now() / 1000)) return null;
    return dados as DadosToken;
  } catch {
    return null;
  }
}
