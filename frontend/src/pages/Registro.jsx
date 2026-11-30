import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { registrar } from "../api/horarios";
import { CARGOS } from "../permissoes";

const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Registro() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // O botão "Sou docente" da página inicial já abre o cadastro com o cargo Docente marcado.
  const cargoInicial = CARGOS.some((c) => c.valor === params.get("cargo")) ? params.get("cargo") : "";

  const [form, setForm] = useState({ nome: "", email: "", senha: "", confirmar: "", cargo: cargoInicial });
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [sucesso, setSucesso] = useState("");

  const alterar = (campo) => (e) => setForm({ ...form, [campo]: e.target.value });

  async function handleRegistrar(e) {
    e.preventDefault();
    setErro("");

    // Validações rápidas aqui; o backend repete todas (nunca confie só no front-end).
    if (form.nome.trim().split(/\s+/).length < 2) return setErro("Informe o nome completo (nome e sobrenome).");
    if (!FORMATO_EMAIL.test(form.email.trim())) return setErro("Informe um e-mail válido.");
    if (form.senha.length < 8) return setErro("A senha deve ter pelo menos 8 caracteres.");
    if (form.senha !== form.confirmar) return setErro("As senhas não conferem.");
    if (!form.cargo) return setErro("Escolha o seu cargo.");

    setEnviando(true);
    try {
      const resposta = await registrar({
        nome: form.nome,
        email: form.email,
        senha: form.senha,
        cargo: form.cargo,
      });
      setSucesso(resposta.mensagem);
    } catch (e2) {
      setErro(e2.message);
    } finally {
      setEnviando(false);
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
          <h2 style={{ fontSize: 26, lineHeight: 1.25, margin: "0 0 8px" }}>Solicite o seu acesso</h2>
          <p style={{ color: "#aab0c4", fontSize: 13 }}>
            O cadastro é analisado pela Comissão de Horários antes de liberar o acesso ao sistema.
          </p>
        </div>
        <div style={{ fontSize: 11, color: "#8a90a6" }}>Departamento Acadêmico de Computação — UTFPR</div>
      </div>

      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
        {sucesso ? (
          <div style={{ width: 340 }}>
            <h2 style={{ fontSize: 22, margin: "0 0 12px" }}>Cadastro enviado</h2>
            <div className="ok-box">
              <span>{sucesso}</span>
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
              <button className="action" onClick={() => navigate("/login")}>
                Ir para o login
              </button>
              <button className="secundario" onClick={() => navigate("/")}>
                Voltar ao início
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleRegistrar} style={{ width: 340 }}>
            <Link to="/" style={{ fontSize: 13, color: "var(--muted)", display: "block", marginBottom: 18 }}>
              ← Voltar ao início
            </Link>
            <h2 style={{ fontSize: 22, margin: "0 0 4px" }}>Registrar-se</h2>
            <div className="sub">Use o seu e-mail institucional do DACOM.</div>

            {erro && (
              <div className="erro-box" style={{ marginBottom: 14 }}>
                {erro}
              </div>
            )}

            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 13, display: "block", marginBottom: 5 }}>Nome completo</label>
              <input style={{ width: "100%" }} value={form.nome} onChange={alterar("nome")} autoComplete="name" />
            </div>
            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 13, display: "block", marginBottom: 5 }}>E-mail</label>
              <input
                type="email"
                placeholder="nome@utfpr.edu.br"
                style={{ width: "100%" }}
                value={form.email}
                onChange={alterar("email")}
                autoComplete="email"
              />
            </div>
            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 13, display: "block", marginBottom: 5 }}>Senha (mínimo de 8 caracteres)</label>
              <input
                type="password"
                style={{ width: "100%" }}
                value={form.senha}
                onChange={alterar("senha")}
                autoComplete="new-password"
              />
            </div>
            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 13, display: "block", marginBottom: 5 }}>Repita a senha</label>
              <input
                type="password"
                style={{ width: "100%" }}
                value={form.confirmar}
                onChange={alterar("confirmar")}
                autoComplete="new-password"
              />
            </div>
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 13, display: "block", marginBottom: 5 }}>Cargo</label>
              <select style={{ width: "100%" }} value={form.cargo} onChange={alterar("cargo")}>
                <option value="">Selecione o seu cargo</option>
                {CARGOS.map((c) => (
                  <option key={c.valor} value={c.valor}>
                    {c.rotulo}
                  </option>
                ))}
              </select>
            </div>

            <button className="action" type="submit" style={{ width: "100%", padding: 11 }} disabled={enviando}>
              {enviando ? "Enviando..." : "Registrar-se"}
            </button>
            <span style={{ display: "block", textAlign: "center", fontSize: 12.5, color: "var(--muted)", marginTop: 14 }}>
              Já tem acesso?{" "}
              <Link to="/login" style={{ color: "var(--primary)" }}>
                Entrar
              </Link>
            </span>
          </form>
        )}
      </div>
    </div>
  );
}
