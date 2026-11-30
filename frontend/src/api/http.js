// Função única que faz TODAS as chamadas ao backend (fetch).
// Ela cuida de: endereço da API, token no cabeçalho, erros e sessão expirada.
import { getToken, limparSessao } from "../auth";

// Em desenvolvimento, o Vite encaminha "/api" para o backend (veja vite.config.js).
// Se quiser apontar para outro endereço, defina VITE_API_URL no arquivo .env.
const BASE = import.meta.env.VITE_API_URL ?? "";

export class ApiError extends Error {
  constructor(status, mensagem, detalhes = []) {
    super(mensagem);
    this.status = status;
    this.detalhes = detalhes;
  }
}

export async function requisitar(caminho, { metodo = "GET", corpo, params, semAuth = false } = {}) {
  const url = new URL(`${BASE}${caminho}`, window.location.origin);
  Object.entries(params ?? {}).forEach(([chave, valor]) => {
    if (valor !== undefined && valor !== null && valor !== "") url.searchParams.set(chave, valor);
  });

  const headers = {};
  if (corpo) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (token && !semAuth) headers.Authorization = `Bearer ${token}`;

  let resposta;
  try {
    resposta = await fetch(url, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  } catch {
    throw new ApiError(0, "Não foi possível conectar ao servidor. Verifique se o backend está rodando.");
  }

  const dados = await resposta.json().catch(() => null);

  if (!resposta.ok) {
    // 401 fora do login = sessão inválida/expirada: limpa a sessão e volta ao login.
    if (resposta.status === 401 && !semAuth) {
      limparSessao();
      sessionStorage.setItem("dacom_msg", "Sua sessão expirou. Faça login novamente.");
      window.location.assign("/login");
    }
    throw new ApiError(resposta.status, dados?.erro || `Erro ${resposta.status} ao falar com o servidor.`, dados?.detalhes || []);
  }
  return dados;
}
