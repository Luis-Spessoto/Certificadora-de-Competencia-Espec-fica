// Sessão do usuário no navegador: guardamos o token (e os dados do usuário)
// que o backend devolve no login. A validação de verdade é feita no backend.
const CHAVE_TOKEN = "dacom_token";
const CHAVE_USUARIO = "dacom_usuario";

export function salvarSessao(token, usuario) {
  localStorage.setItem(CHAVE_TOKEN, token);
  localStorage.setItem(CHAVE_USUARIO, JSON.stringify(usuario));
}

export function limparSessao() {
  localStorage.removeItem(CHAVE_TOKEN);
  localStorage.removeItem(CHAVE_USUARIO);
}

export function getToken() {
  return localStorage.getItem(CHAVE_TOKEN);
}

export function getUsuario() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_USUARIO));
  } catch {
    return null;
  }
}

// O token é um JWT: o 2º pedaço guarda a data de expiração ("exp").
function lerValidade(token) {
  try {
    const corpo = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(corpo)).exp;
  } catch {
    return null;
  }
}

export function sessaoValida() {
  const token = getToken();
  if (!token) return false;
  const exp = lerValidade(token);
  return Boolean(exp && exp * 1000 > Date.now());
}
