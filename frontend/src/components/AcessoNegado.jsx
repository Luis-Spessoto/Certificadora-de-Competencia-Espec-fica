import { Link } from "react-router-dom";
import { getUsuario } from "../auth";
import { paginaInicial } from "../permissoes";

// Mostrada quando o usuário está logado, mas o cargo dele não permite abrir a tela.
export default function AcessoNegado() {
  const usuario = getUsuario();
  return (
    <div className="erro-box">
      <b>Acesso negado</b>
      <span>O seu cargo ({usuario?.cargo}) não tem permissão para abrir esta tela.</span>
      <Link to={paginaInicial(usuario)} style={{ color: "inherit", textDecoration: "underline" }}>
        Voltar para a minha página inicial
      </Link>
    </div>
  );
}
