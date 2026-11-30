import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { login } from "../api/horarios";
import { getUsuario, salvarSessao, sessaoValida } from "../auth";
import { paginaInicial } from "../permissoes";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  // Aviso exibido quando o usuário tentou abrir uma tela interna sem estar logado
  // (vem do ProtectedRoute) ou quando a sessão expirou (vem da camada de API).
  const [aviso] = useState(() => {
    const expirou = sessionStorage.getItem("dacom_msg");
    sessionStorage.removeItem("dacom_msg");
    return location.state?.mensagem || expirou || "";
  });

  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

  // Quem já está logado não precisa ver o login de novo.
  if (sessaoValida() && Array.isArray(getUsuario()?.permissoes)) {
    return <Navigate to={paginaInicial(getUsuario())} replace />;
  }

  async function handleEntrar(e) {
    e.preventDefault();
    setErro("");

    // Validação rápida no front-end, antes de chamar o backend.
    if (!email || !senha) {
      setErro("Preencha e-mail e senha para continuar.");
      return;
    }

    setCarregando(true);
    try {
      // O backend confere a senha e devolve um token de acesso.
      const { token, usuario } = await login(email, senha);
      salvarSessao(token, usuario);
      navigate(paginaInicial(usuario));
    } catch (e2) {
      setErro(e2.message);
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      <div
        style={{
          width: "40%",
          background: "var(--ink)",
          color: "#fff",
          padding: 40,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div>
          <span style={{ fontSize: 12, color: "#aab0c4", display: "block" }}>UTFPR-CP</span>
          <b style={{ fontSize: 14 }}>DACOM Horários</b>
        </div>
        <div>
          <h2 style={{ fontSize: 26, lineHeight: 1.25, margin: "0 0 8px" }}>Plataforma centralizada</h2>
          <p style={{ color: "#aab0c4", fontSize: 13 }}>Controle e verificação de horários</p>
        </div>
        <div style={{ fontSize: 11, color: "#8a90a6" }}>Departamento Acadêmico de Computação — UTFPR</div>
      </div>

      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <form onSubmit={handleEntrar} style={{ width: 320 }}>
          <Link to="/" style={{ fontSize: 13, color: "var(--muted)", display: "block", marginBottom: 18 }}>
            ← Voltar ao início
          </Link>
          <h2 style={{ fontSize: 22, margin: "0 0 4px" }}>Entrar no sistema</h2>
          <div className="sub">Use seu e-mail institucional do DACOM.</div>

          {aviso && <div className="aviso-box">{aviso}</div>}
          {erro && (
            <div className="erro-box" style={{ marginBottom: 14 }}>
              {erro}
            </div>
          )}

          <div style={{ marginBottom: 14 }}>
            <label style={{ fontSize: 13, display: "block", marginBottom: 5 }}>E-mail</label>
            <input
              type="email"
              placeholder="nome@utfpr.edu.br"
              style={{ width: "100%" }}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div style={{ marginBottom: 14 }}>
            <label style={{ fontSize: 13, display: "block", marginBottom: 5 }}>Senha</label>
            <input type="password" style={{ width: "100%" }} value={senha} onChange={(e) => setSenha(e.target.value)} />
          </div>
          <button className="action" type="submit" style={{ width: "100%", padding: 11 }} disabled={carregando}>
            {carregando ? "Entrando..." : "Entrar"}
          </button>
          <span style={{ display: "block", textAlign: "center", fontSize: 12.5, color: "var(--muted)", marginTop: 14 }}>
            Ainda não tem acesso?{" "}
            <Link to="/registro" style={{ color: "var(--primary)" }}>
              Registrar-se
            </Link>
          </span>
        </form>
      </div>
    </div>
  );
}
