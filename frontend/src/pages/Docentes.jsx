import { useState } from "react";
import { Link } from "react-router-dom";
import { getDocentes } from "../api/horarios";
import Badge from "../components/Badge";
import Estado from "../components/Estado";
import { useFetch } from "../hooks/useFetch";
import { STATUS, fmt } from "../utils";

export default function Docentes() {
  const { dados, erro, carregando, recarregar } = useFetch(() => getDocentes(), []);
  const [busca, setBusca] = useState("");
  const [status, setStatus] = useState("");

  if (erro || !dados) return <Estado carregando={carregando} erro={erro} onTentarNovamente={recarregar} />;

  // Filtros feitos aqui mesmo, sem nova chamada ao backend: a lista responde a cada letra digitada.
  const filtrados = dados.docentes.filter(
    (d) => d.nome.toLowerCase().includes(busca.toLowerCase()) && (!status || d.status === status)
  );

  return (
    <div>
      <h2>Docentes</h2>
      <div className="sub">
        Consulta e filtragem por carga horária · {dados.periodo.ano} (média anual)
      </div>

      <div className="toolbar">
        <input placeholder="Buscar por nome..." value={busca} onChange={(e) => setBusca(e.target.value)} />
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Todos os status</option>
          <option value="abaixo">Abaixo da meta</option>
          <option value="dentro">Dentro da meta</option>
          <option value="acima">Acima da meta</option>
        </select>
      </div>

      <div className="panel">
        <table>
          <thead>
            <tr>
              <th>Docente</th>
              <th>Disciplinas</th>
              <th>Carga (aulas/semana)</th>
              <th>Meta</th>
              <th>Situação</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.map((d) => (
              <tr key={d.id}>
                <td>
                  <Link to={`/docentes/${d.id}`} style={{ color: "var(--primary)" }}>
                    {d.nome}
                  </Link>
                </td>
                <td>{d.disciplinas}</td>
                <td>{fmt(d.cargaHoraria)}</td>
                <td>{fmt(d.meta)}</td>
                <td>{d.situacao}</td>
                <td>
                  <Badge tipo={STATUS[d.status].tipo}>{STATUS[d.status].texto}</Badge>
                </td>
              </tr>
            ))}
            {filtrados.length === 0 && (
              <tr>
                <td colSpan={6} style={{ color: "var(--muted)" }}>
                  Nenhum docente encontrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
