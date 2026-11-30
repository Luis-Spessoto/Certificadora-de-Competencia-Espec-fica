import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getUsuario, limparSessao, sessaoValida } from "../auth";
import { paginaInicial } from "../permissoes";

const OFERTA = [
  { ico: "🗓️", titulo: "Grade consolidada", texto: "Mapa semanal de todos os docentes, disciplinas, turmas e salas, por ano e semestre." },
  { ico: "📊", titulo: "Indicadores de carga", texto: "Média semanal de aulas por docente, comparada à meta institucional considerando reduções." },
  { ico: "⚠️", titulo: "Inconsistências", texto: "Conflitos de horário, uso duplicado de salas e cargas incompatíveis com a situação funcional." },
  { ico: "🛡️", titulo: "Conformidade LDB", texto: "Verificação da média anual de 8 horas semanais (9,6 aulas) exigida pela legislação." },
];

export default function Landing() {
  const navigate = useNavigate();
  const [, atualizar] = useState(0);
  const logado = sessaoValida() && Array.isArray(getUsuario()?.permissoes);
  const usuario = getUsuario();

  function sair() {
    limparSessao();
    atualizar((n) => n + 1);
  }

  return (
    <div>
      <header
        style={{
          background: "var(--ink)",
          color: "#fff",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "18px 40px",
        }}
      >
        <div>
          <span style={{ fontSize: 12, color: "#aab0c4", display: "block" }}>UTFPR - Cornélio Procópio</span>
          <b style={{ fontSize: 15 }}>DACOM Gestão de Horários</b>
        </div>

        {/* Canto superior direito: registrar-se e entrar (ou, se já logado, ir ao sistema e sair) */}
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {logado ? (
            <>
              <span style={{ fontSize: 12.5, color: "#aab0c4" }}>{usuario.nome}</span>
              <button className="btn-claro" onClick={() => navigate(paginaInicial(usuario))}>
                Ir para o sistema
              </button>
              <button className="btn-contorno" onClick={sair}>
                Sair
              </button>
            </>
          ) : (
            <>
              <button className="btn-contorno" onClick={() => navigate("/registro")}>
                Registrar-se
              </button>
              <button className="btn-claro" onClick={() => navigate("/login")}>
                Entrar
              </button>
            </>
          )}
        </div>
      </header>

      <div style={{ padding: "70px 40px 50px", maxWidth: 680 }}>
        <div style={{ fontSize: 13, fontWeight: 600 }}>Departamento Acadêmico de Computação</div>
        <h1 style={{ fontSize: 40, lineHeight: 1.15, margin: "12px 0 16px" }}>
          Gestão e acompanhamento da carga horária docente
        </h1>
        <p style={{ color: "var(--muted)", fontSize: 15, lineHeight: 1.6, marginBottom: 28 }}>
          Consolide os mapas de horários coletados, acompanhe indicadores por docente e pelo
          departamento, e verifique o atendimento aos requisitos legais e institucionais.
        </p>
        <div style={{ display: "flex", gap: 12 }}>
          <button className="action" onClick={() => navigate(logado ? paginaInicial(usuario) : "/login")}>
            Acessar o sistema
          </button>
          {!logado && (
            <button className="btn-claro" onClick={() => navigate("/registro?cargo=docente")}>
              Sou docente
            </button>
          )}
        </div>
      </div>

      <div style={{ background: "#ececf0", padding: "40px" }}>
        <h2 style={{ fontSize: 20, margin: "0 0 20px", padding: "0 0 0 40px" }}>O que a plataforma oferta</h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 16,
            padding: "0 40px",
          }}
        >
          {OFERTA.map((o) => (
            <div key={o.titulo} style={{ background: "#fff", borderRadius: 10, padding: 20 }}>
              <div style={{ fontSize: 18, marginBottom: 8 }}>{o.ico}</div>
              <b style={{ display: "block", fontSize: 14, marginBottom: 6 }}>{o.titulo}</b>
              <p style={{ fontSize: 12.5, color: "var(--muted)", margin: 0 }}>{o.texto}</p>
            </div>
          ))}
        </div>
      </div>

      <footer
        style={{
          textAlign: "center",
          padding: 16,
          fontSize: 12,
          color: "var(--muted)",
          borderTop: "1px solid var(--border)",
        }}
      >
        DACOM - Universidade Tecnológica Federal do Paraná - Campus Cornélio Procópio ·{" "}
        <Link to="/registro" style={{ color: "inherit" }}>
          Criar conta
        </Link>
      </footer>
    </div>
  );
}
