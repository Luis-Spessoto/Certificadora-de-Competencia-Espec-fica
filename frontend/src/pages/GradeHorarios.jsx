import { useState } from "react";
import { getGrade } from "../api/horarios";
import Estado from "../components/Estado";
import { useFetch } from "../hooks/useFetch";
import { fmt } from "../utils";

const DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export default function GradeHorarios() {
  const { dados, erro, carregando, recarregar } = useFetch(() => getGrade(), []);
  const [dia, setDia] = useState("");
  const [busca, setBusca] = useState("");

  if (erro || !dados) return <Estado carregando={carregando} erro={erro} onTentarNovamente={recarregar} />;

  const texto = busca.toLowerCase();
  const aulas = dados.aulas.filter(
    (a) =>
      (!dia || a.dia === dia) &&
      (!texto || [a.disciplina, a.sala, ...a.docentes].some((campo) => campo.toLowerCase().includes(texto)))
  );

  return (
    <div>
      <h2>Grade de horários</h2>
      <div className="sub">
        Mapa semanal consolidado · {dados.periodo.ano} · {aulas.length} aula(s)
      </div>

      <div className="toolbar">
        <input placeholder="Docente, disciplina ou sala..." value={busca} onChange={(e) => setBusca(e.target.value)} />
        <select value={dia} onChange={(e) => setDia(e.target.value)}>
          <option value="">Todos os dias</option>
          {DIAS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      <div className="panel">
        <table>
          <thead>
            <tr>
              <th>Dia</th>
              <th>Horário</th>
              <th>Docente(s)</th>
              <th>Disciplina</th>
              <th>Turma</th>
              <th>Sala</th>
              <th>Aulas</th>
            </tr>
          </thead>
          <tbody>
            {aulas.map((a) => (
              <tr key={a.id}>
                <td>{a.dia}</td>
                <td>{a.hora}</td>
                <td>{a.docentes.join(", ")}</td>
                <td>{a.disciplina}</td>
                <td>{a.turma}</td>
                <td>{a.sala}</td>
                <td>{fmt(a.aulas)}</td>
              </tr>
            ))}
            {aulas.length === 0 && (
              <tr>
                <td colSpan={7} style={{ color: "var(--muted)" }}>
                  Nenhuma aula encontrada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
