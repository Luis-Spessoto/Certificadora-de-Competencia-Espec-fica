import { useState } from "react";
import { Link } from "react-router-dom";
import { getIndicadores } from "../api/horarios";
import Badge from "../components/Badge";
import Card from "../components/Card";
import Estado from "../components/Estado";
import { useFetch } from "../hooks/useFetch";
import { fmt } from "../utils";

const COR_STATUS = { abaixo: "var(--bad)", acima: "var(--warn)", dentro: "var(--ok)" };

export default function Dashboard() {
  const [ano, setAno] = useState("");
  const [semestre, setSemestre] = useState("anual");

  // Busca os indicadores no backend; busca de novo quando o ano ou o semestre mudam.
  const { dados, erro, carregando, recarregar } = useFetch(
    () => getIndicadores({ ano, semestre: semestre === "anual" ? "" : semestre }),
    [ano, semestre]
  );

  if (erro || !dados) return <Estado carregando={carregando} erro={erro} onTentarNovamente={recarregar} />;

  // Do menor para o maior, como no Figma.
  const ordenados = [...dados.docentes].sort((a, b) => a.cargaHoraria - b.cargaHoraria);
  const escala = Math.max(12, ...dados.docentes.map((d) => Math.max(d.cargaHoraria, d.meta)));
  const atencao = ordenados
    .filter((d) => d.status === "abaixo")
    .sort((a, b) => a.cargaHoraria - a.meta - (b.cargaHoraria - b.meta))
    .slice(0, 5);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
        <div>
          <h2>Painel central</h2>
          <div className="sub">Carga horária docente</div>
        </div>
        <div className="filtros">
          <select value={ano || dados.periodo.ano} onChange={(e) => setAno(e.target.value)}>
            {dados.anosDisponiveis.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select value={semestre} onChange={(e) => setSemestre(e.target.value)}>
            <option value="anual">Média anual</option>
            <option value="1">1º semestre</option>
            <option value="2">2º semestre</option>
          </select>
        </div>
      </div>

      <div className="stat-grid">
        <Card rotulo="DOCENTES ATIVOS" valor={dados.total} nota={`${dados.cadastrados} cadastrados no total`} />
        <Card
          rotulo="MÉDIA SEMANAL DO DACOM"
          valor={`${fmt(dados.media)} aulas`}
          nota={`${fmt(dados.mediaHoras)} h/semana · mínimo LDB ${fmt(dados.minimoLdb)}`}
          cor="var(--warn)"
        />
        <Card
          rotulo="ABAIXO DA META"
          valor={dados.abaixo}
          nota={`${dados.emConformidade} docentes em conformidade`}
          cor="var(--bad)"
        />
        <Card rotulo="INCONSISTÊNCIAS" valor={dados.inconsistencias} nota={`${dados.altas} de severidade alta`} />
      </div>

      <div className="two-col">
        <div className="panel">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0 }}>Distribuição de carga por docente</h3>
            <Link to="/docentes" style={{ fontSize: 12, color: "var(--primary)" }}>
              Ver todos
            </Link>
          </div>
          <div className="sub" style={{ margin: "4px 0 14px" }}>
            Aulas semanais x meta individual (base do regime menos reduções).
          </div>
          {ordenados.slice(0, 9).map((d) => (
            <div className="bar-row" key={d.id}>
              <span className="name">{d.nome}</span>
              <div className="ptrack">
                <div
                  className="pfill"
                  style={{ width: `${(d.cargaHoraria / escala) * 100}%`, background: COR_STATUS[d.status] }}
                />
                <div className="ptick" style={{ left: `${(d.meta / escala) * 100}%` }} />
              </div>
              <span className="bar-val" style={{ width: 70 }}>
                {fmt(d.cargaHoraria)} / {fmt(d.meta)}
              </span>
            </div>
          ))}
        </div>

        <div className="panel">
          <h3 style={{ marginBottom: 2 }}>Atenção Imediata</h3>
          <div className="sub" style={{ marginBottom: 14 }}>
            Docentes fora da faixa esperada
          </div>
          {atencao.length === 0 && <p className="sub">Nenhum docente abaixo da meta.</p>}
          {atencao.map((d) => (
            <div className="caso" key={d.id}>
              <div className="linha">
                <Link to={`/docentes/${d.id}`} style={{ color: "inherit" }}>
                  {d.nome}
                </Link>
                <Badge tipo="bad">Abaixo do mínimo</Badge>
              </div>
              <div className="detalhe">
                {fmt(d.cargaHoraria)} aulas · meta {fmt(d.meta)} · {fmt(d.cargaHoraria - d.meta)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
