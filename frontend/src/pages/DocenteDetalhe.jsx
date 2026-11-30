import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { criarReducao, getDocentePorId, removerReducao } from "../api/horarios";
import Badge from "../components/Badge";
import Estado from "../components/Estado";
import { getUsuario } from "../auth";
import { useFetch } from "../hooks/useFetch";
import { temPermissao } from "../permissoes";
import { STATUS, fmt } from "../utils";

// "idFixo" é usado na tela "Meu horário" (o docente vê só o próprio registro).
export default function DocenteDetalhe({ idFixo }) {
  // O :id vem da URL, ex.: /docentes/3 -> id = "3"
  const { id: idDaUrl } = useParams();
  const id = idFixo ?? idDaUrl;
  const { dados: docente, erro, carregando, recarregar } = useFetch(() => getDocentePorId(id), [id]);

  const usuario = getUsuario();
  const podeEditar = temPermissao(usuario, "editar_reducoes");
  const [form, setForm] = useState({ tipo: "pos_graduacao", aulas: "", vigencia: "", observacao: "" });
  const [erroForm, setErroForm] = useState("");
  const [salvando, setSalvando] = useState(false);

  if (erro || !docente) return <Estado carregando={carregando} erro={erro} onTentarNovamente={recarregar} />;

  async function adicionarReducao(e) {
    e.preventDefault();
    setErroForm("");
    setSalvando(true);
    try {
      await criarReducao(id, {
        tipo: form.tipo,
        aulas_reduzidas: Number(String(form.aulas).replace(",", ".")),
        inicio: form.vigencia ? `${form.vigencia}-01-01` : null,
        fim: form.vigencia ? `${form.vigencia}-12-31` : null,
        observacao: form.observacao,
      });
      setForm({ ...form, aulas: "", observacao: "" });
      recarregar();
    } catch (e2) {
      setErroForm(e2.message);
    } finally {
      setSalvando(false);
    }
  }

  async function remover(idReducao) {
    if (!window.confirm("Remover esta redução de carga?")) return;
    try {
      await removerReducao(idReducao);
      recarregar();
    } catch (e2) {
      setErroForm(e2.message);
    }
  }

  const status = STATUS[docente.status];

  return (
    <div>
      {temPermissao(usuario, "docentes") && (
        <Link to="/docentes" style={{ fontSize: 13, color: "var(--primary)" }}>
          ← Voltar para lista de docentes
        </Link>
      )}
      <h2 style={{ marginTop: 14 }}>{docente.nome}</h2>
      <div className="sub">
        {docente.disciplinas} disciplina(s) · {fmt(docente.cargaHoraria)} aulas semanais · meta {fmt(docente.meta)}
      </div>

      <div className="panel">
        <h3>Situação funcional</h3>
        <p style={{ fontSize: 13, margin: "0 0 8px" }}>
          <b>{docente.situacao}</b>
        </p>
        <Badge tipo={status.tipo}>{status.texto} da meta</Badge>

        <h3 style={{ marginTop: 18 }}>Reduções de carga</h3>
        {docente.reducoes.length === 0 ? (
          <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>Sem reduções cadastradas — carga integral.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Tipo</th>
                <th>Aulas reduzidas</th>
                <th>Vigência</th>
                <th>Observação</th>
                {podeEditar && <th />}
              </tr>
            </thead>
            <tbody>
              {docente.reducoes.map((r) => (
                <tr key={r.id}>
                  <td>{r.rotulo}</td>
                  <td>{fmt(r.aulasReduzidas)}</td>
                  <td>{r.inicio ? `${r.inicio.slice(0, 4)}–${(r.fim || r.inicio).slice(0, 4)}` : "Permanente"}</td>
                  <td>{r.observacao || "—"}</td>
                  {podeEditar && (
                    <td>
                      <button className="secundario" onClick={() => remover(r.id)}>
                        Remover
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {podeEditar && (
          <form onSubmit={adicionarReducao}>
            <div className="form-linha">
              <div>
                <label>Tipo</label>
                <select value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
                  <option value="pos_graduacao">Pós-graduação</option>
                  <option value="cargo_gestao">Cargo de gestão</option>
                  <option value="outro">Outra</option>
                </select>
              </div>
              <div>
                <label>Aulas reduzidas</label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  style={{ width: 110 }}
                  value={form.aulas}
                  onChange={(e) => setForm({ ...form, aulas: e.target.value })}
                />
              </div>
              <div>
                <label>Ano (vazio = permanente)</label>
                <input
                  type="number"
                  min="2000"
                  style={{ width: 110 }}
                  value={form.vigencia}
                  onChange={(e) => setForm({ ...form, vigencia: e.target.value })}
                />
              </div>
              <div>
                <label>Observação</label>
                <input value={form.observacao} onChange={(e) => setForm({ ...form, observacao: e.target.value })} />
              </div>
              <button className="action" type="submit" disabled={salvando}>
                {salvando ? "Salvando..." : "Adicionar redução"}
              </button>
            </div>
            {erroForm && (
              <div className="erro-box" style={{ marginTop: 10 }}>
                {erroForm}
              </div>
            )}
          </form>
        )}
      </div>

      <div className="panel">
        <h3>Grade de horários</h3>
        {docente.grade.length === 0 ? (
          <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>Nenhuma aula neste período.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Dia</th>
                <th>Horário</th>
                <th>Disciplina</th>
                <th>Turma</th>
                <th>Sala</th>
                <th>Aulas</th>
              </tr>
            </thead>
            <tbody>
              {docente.grade.map((a) => (
                <tr key={a.id}>
                  <td>{a.dia}</td>
                  <td>{a.hora}</td>
                  <td>
                    {a.disciplina}
                    {a.compartilhada && <span style={{ color: "var(--muted)" }}> (compartilhada)</span>}
                  </td>
                  <td>{a.turma}</td>
                  <td>{a.sala}</td>
                  <td>{fmt(a.aulas)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
