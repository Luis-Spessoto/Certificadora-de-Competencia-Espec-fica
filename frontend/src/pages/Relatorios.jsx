import { useState } from "react";
import { gerarRelatorio, getPeriodos } from "../api/horarios";
import Badge from "../components/Badge";
import Estado from "../components/Estado";
import { useFetch } from "../hooks/useFetch";
import { fmt } from "../utils";

// Baixa o relatório como CSV (abre direto no Excel; ";" e acentos funcionam).
function baixarCsv(rel) {
  const linhas = [
    ["Docente", "Situação", "Média (aulas/semana)", "Média (h/semana)", "Meta (aulas)", "Atende"],
    ...rel.linhas.map((l) => [l.nome, l.situacao, fmt(l.media), fmt(l.mediaHoras), fmt(l.minimo), l.atende ? "Sim" : "Não"]),
  ];
  const texto =
    "\uFEFF" + linhas.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([texto], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `relatorio-carga-horaria-${rel.ano}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function Relatorios() {
  const periodos = useFetch(() => getPeriodos(), []);
  const [ano, setAno] = useState("");
  const [semestre, setSemestre] = useState("anual");
  const [relatorio, setRelatorio] = useState(null);
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState("");

  if (periodos.erro || !periodos.dados) {
    return <Estado carregando={periodos.carregando} erro={periodos.erro} onTentarNovamente={periodos.recarregar} />;
  }

  async function handleGerar() {
    setGerando(true);
    setErro("");
    try {
      const dados = await gerarRelatorio({
        ano: Number(ano || periodos.dados.padrao),
        semestre: semestre === "anual" ? null : Number(semestre),
      });
      setRelatorio(dados);
    } catch (e) {
      setErro(e.message);
    } finally {
      setGerando(false);
    }
  }

  return (
    <div>
      <h2>Relatório</h2>
      <div className="sub">Carga horária semanal média por docente, comparada à meta individual</div>

      <div className="toolbar">
        <select value={ano || periodos.dados.padrao} onChange={(e) => setAno(e.target.value)}>
          {periodos.dados.anos.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <select value={semestre} onChange={(e) => setSemestre(e.target.value)}>
          <option value="anual">Relatório anual (média dos semestres)</option>
          <option value="1">1º semestre</option>
          <option value="2">2º semestre</option>
        </select>
        <button className="action" onClick={handleGerar} disabled={gerando}>
          {gerando ? "Gerando..." : "Gerar relatório"}
        </button>
      </div>

      {erro && <div className="erro-box">{erro}</div>}

      {relatorio && (
        <div className="panel">
          <h3>{relatorio.periodo}</h3>
          <p className="sub" style={{ margin: "0 0 12px" }}>
            {relatorio.resumo.atendem} de {relatorio.resumo.total} docentes atendem à meta · média do departamento{" "}
            {fmt(relatorio.resumo.mediaDepartamento)} aulas (mínimo LDB {fmt(relatorio.minimoLdb)})
          </p>
          <table>
            <thead>
              <tr>
                <th>Docente</th>
                <th>Média (aulas/sem.)</th>
                <th>Média (h/sem.)</th>
                <th>Meta individual</th>
                <th>Situação</th>
                <th>Atende?</th>
              </tr>
            </thead>
            <tbody>
              {relatorio.linhas.map((l) => (
                <tr key={l.id}>
                  <td>{l.nome}</td>
                  <td>{fmt(l.media)}</td>
                  <td>{fmt(l.mediaHoras)}</td>
                  <td>{fmt(l.minimo)}</td>
                  <td>{l.situacao}</td>
                  <td>
                    <Badge tipo={l.atende ? "ok" : "bad"}>{l.atende ? "Atende" : "Não atende"}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="toolbar no-print" style={{ marginTop: 14, marginBottom: 0 }}>
            <button className="action" onClick={() => baixarCsv(relatorio)}>
              Exportar CSV
            </button>
            <button className="secundario" onClick={() => window.print()}>
              Imprimir / salvar PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
