import { Navigate } from "react-router-dom";
import { getUsuario, limparSessao, sessaoValida } from "../auth";
import { temPermissao } from "../permissoes";
import AcessoNegado from "./AcessoNegado";
import LayoutComMenu from "./LayoutComMenu";

// Protege as telas internas:
// 1) sem sessão válida (token existente e não expirado) -> vai para o login, com aviso;
// 2) logado, mas sem a permissão exigida pela tela -> "Acesso negado".
// Atenção: isto melhora a experiência. A segurança de verdade é o backend, que confere
// o token e o cargo em CADA requisição (um usuário não ganha acesso só mexendo no front-end).
export default function ProtectedRoute({ permissao, children }) {
  const usuario = getUsuario();
  if (!sessaoValida() || !Array.isArray(usuario?.permissoes)) {
    limparSessao();
    return (
      <Navigate
        to="/login"
        state={{ mensagem: "Você precisa fazer login para acessar essa página." }}
        replace
      />
    );
  }
  return (
    <LayoutComMenu>{!permissao || temPermissao(usuario, permissao) ? children : <AcessoNegado />}</LayoutComMenu>
  );
}
