import { NavLink, useNavigate } from "react-router-dom";
import { getUsuario, limparSessao } from "../auth";
import { temPermissao } from "../permissoes";

// Itens do menu, na ordem do Figma. Cada um só aparece se o cargo tiver a permissão indicada.
const ITENS = [
  { to: "/painel", label: "📋 Painel", permissao: "painel" },
  { to: "/meu-horario", label: "🧑‍🏫 Meu horário", permissao: "meu_horario" },
  { to: "/docentes", label: "👥 Docentes", permissao: "docentes" },
  { to: "/grade", label: "🗓️ Grade de horários", permissao: "grade" },
  { to: "/inconsistencias", label: "⚠️ Inconsistências", permissao: "inconsistencias" },
  { to: "/relatorio", label: "📄 Relatório", permissao: "relatorio" },
  { to: "/importacao", label: "⬆️ Importação de Dados", permissao: "importacao" },
  { to: "/usuarios", label: "🔑 Usuários", permissao: "usuarios" },
];

export default function Sidebar() {
  const navigate = useNavigate();
  const usuario = getUsuario();

  function handleSair() {
    limparSessao();
    navigate("/login");
  }

  return (
    <aside
      className="no-print"
      style={{
        width: 220,
        flexShrink: 0,
        background: "var(--ink)",
        color: "#c7cadd",
        padding: "18px 12px",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div style={{ padding: "6px 10px 20px" }}>
        <span style={{ fontSize: 11, color: "#8a90a6", display: "block" }}>UTFPR-CP</span>
        <b style={{ fontSize: 14, color: "#fff" }}>DACOM Horários</b>
      </div>

      <nav style={{ flex: 1 }}>
        {ITENS.filter((item) => temPermissao(usuario, item.permissao)).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            style={({ isActive }) => ({
              display: "block",
              padding: "10px 12px",
              borderRadius: 7,
              fontSize: 13.5,
              marginBottom: 3,
              textDecoration: "none",
              color: isActive ? "#fff" : "#aab0c4",
              background: isActive ? "var(--primary)" : "transparent",
            })}
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* Quem está logado, com o botão Sair ao lado */}
      <div
        style={{
          borderTop: "1px solid #2a2d3a",
          paddingTop: 12,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12.5, color: "#fff", overflowWrap: "anywhere" }}>{usuario?.nome ?? "Usuário"}</div>
          <div style={{ fontSize: 11, color: "#8a90a6", lineHeight: 1.3 }}>{usuario?.cargo}</div>
        </div>
        <button className="btn-sair" onClick={handleSair}>
          Sair
        </button>
      </div>
    </aside>
  );
}
