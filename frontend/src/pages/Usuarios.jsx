import { useState } from "react";
import { atualizarUsuario, listarUsuarios } from "../api/horarios";
import Badge from "../components/Badge";
import Estado from "../components/Estado";
import { getUsuario } from "../auth";
import { useFetch } from "../hooks/useFetch";
import { CARGOS } from "../permissoes";

const STATUS = {
  pendente: { tipo: "warn", texto: "Pendente" },
  ativo: { tipo: "ok", texto: "Ativo" },
  recusado: { tipo: "bad", texto: "Recusado" },
};

const quando = (iso) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "—");

// Tela da Comissão de Horários: aprova ou recusa cadastros, ajusta o cargo
// e liga cada conta de docente ao seu registro de docente.
export default function Usuarios() {
  const { dados, erro, carregando, recarregar } = useFetch(() => listarUsuarios(), []);
  const [filtro, setFiltro] = useState("todos");
  const [erroAcao, setErroAcao] = useState("");
  const eu = getUsuario();

  if (erro || !dados) return <Estado carregando={carregando} erro={erro} onTentarNovamente={recarregar} />;

  async function alterar(id, mudancas) {
    setErroAcao("");
    try {
      await atualizarUsuario(id, mudancas);
      recarregar();
    } catch (e) {
      setErroAcao(e.message);
    }
  }

  const pendentes = dados.usuarios.filter((u) => u.status === "pendente").length;
  const lista = dados.usuarios.filter((u) => filtro === "todos" || u.status === filtro);

  return (
    <div>
      <h2>Usuários</h2>
      <div className="sub">
        {pendentes > 0
          ? `${pendentes} cadastro(s) aguardando a sua aprovação`
          : "Nenhum cadastro aguardando aprovação"}
      </div>

      <div className="toolbar">
        <select value={filtro} onChange={(e) => setFiltro(e.target.value)}>
          <option value="todos">Todos os status</option>
          <option value="pendente">Pendentes</option>
          <option value="ativo">Ativos</option>
          <option value="recusado">Recusados</option>
        </select>
      </div>

      {erroAcao && (
        <div className="erro-box" style={{ marginBottom: 14 }}>
          {erroAcao}
        </div>
      )}

      <div className="panel">
        <table>
          <thead>
            <tr>
              <th>Nome</th>
              <th>E-mail</th>
              <th>Cargo</th>
              <th>Docente vinculado</th>
              <th>Cadastro</th>
              <th>Status</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((u) => {
              const sou = u.id === eu?.id;
              return (
                <tr key={u.id}>
                  <td>
                    {u.nome}
                    {sou && <span style={{ color: "var(--muted)" }}> (você)</span>}
                  </td>
                  <td>{u.email}</td>
                  <td>
                    <select
                      className="compacto"
                      value={u.perfil}
                      disabled={sou}
                      onChange={(e) => alterar(u.id, { perfil: e.target.value })}
                    >
                      {CARGOS.map((c) => (
                        <option key={c.valor} value={c.valor}>
                          {c.rotulo}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    {u.perfil === "docente" ? (
                      <select
                        className="compacto"
                        value={u.docenteId ?? ""}
                        onChange={(e) => alterar(u.id, { docenteId: e.target.value || null })}
                      >
                        <option value="">Sem vínculo</option>
                        {dados.docentes.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.nome}
                          </option>
                        ))}
                      </select>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>{quando(u.criadoEm)}</td>
                  <td>
                    <Badge tipo={STATUS[u.status].tipo}>{STATUS[u.status].texto}</Badge>
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {u.status !== "ativo" && (
                      <button className="action" onClick={() => alterar(u.id, { status: "ativo" })}>
                        Aprovar
                      </button>
                    )}{" "}
                    {u.status !== "recusado" && !sou && (
                      <button className="secundario" onClick={() => alterar(u.id, { status: "recusado" })}>
                        {u.status === "ativo" ? "Revogar" : "Recusar"}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {lista.length === 0 && (
              <tr>
                <td colSpan={7} style={{ color: "var(--muted)" }}>
                  Nenhum usuário neste filtro.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
