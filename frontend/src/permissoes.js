// As permissões vêm do backend (no login, dentro de "usuario.permissoes").
// Aqui só existem funções de apoio; a regra de verdade está em backend/src/permissoes.js
// e é conferida no servidor em TODA requisição.

// Opções do campo "Cargo" no cadastro (o valor é o que o backend espera).
export const CARGOS = [
  { valor: "comissao", rotulo: "Administrador / Comissão de Horários DACOM" },
  { valor: "chefia", rotulo: "Chefia do DACOM" },
  { valor: "docente", rotulo: "Docente" },
];

export const temPermissao = (usuario, permissao) => Boolean(usuario?.permissoes?.includes(permissao));

// Página em que cada cargo "aterrissa" depois do login.
export function paginaInicial(usuario) {
  if (temPermissao(usuario, "painel")) return "/painel";
  if (temPermissao(usuario, "meu_horario")) return "/meu-horario";
  return "/grade";
}
