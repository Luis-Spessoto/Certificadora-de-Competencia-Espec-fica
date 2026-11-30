import { useState } from "react";
import { executarImportacao, getImportacaoStatus } from "../api/horarios";
import Badge from "../components/Badge";
import Estado from "../components/Estado";
import { getUsuario } from "../auth";
import { useFetch } from "../hooks/useFetch";
import { temPermissao } from "../permissoes";

const quando = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR") : "—");
const BADGE = { sucesso: "ok", erro: "bad", em_andamento: "warn" };

export default function ImportacaoDados() {
  const { dados, erro, carregando, recarregar } = useFetch(() => getImportacaoStatus(), []);
  const podeImportar = temPermissao(getUsuario(), "importar");
  const [importando, setImportando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [erroImportacao, setErroImportacao] = useState(null);

  if (erro || !dados) return <Estado carregando={carregando} erro={erro} onTentarNovamente={recarregar} />;

  // Pede ao backend para ler a planilha de novo e atualizar o banco.
  async function handleImportar() {
    setImportando(true);
    setResultado(null);
    setErroImportacao(null);
    try {
      setResultado(await executarImportacao());
    } catch (e) {
      setErroImportacao(e);
    } finally {
      setImportando(false);
      recarregar();
    }
  }

  return (
    <div>
      <h2>Importação de Dados</h2>
      <div className="sub">Sincronização com a planilha de horários do DACOM</div>

      <div className="panel">
        <p style={{ fontSize: 13, margin: "0 0 4px" }}>
          Fonte configurada: <b>{dados.fonteConfigurada}</b>
        </p>
        <p style={{ fontSize: 13, margin: "0 0 12px" }}>
          Última importação: <b>{dados.ultima ? quando(dados.ultima.finalizadaEm || dados.ultima.iniciadaEm) : "nunca"}</b>
          {" · "}
          {dados.totalDocentes} docentes · {dados.totalTurmas} turmas no banco
        </p>
        <button className="action" onClick={handleImportar} disabled={importando || !podeImportar}>
          {importando ? "Importando..." : "Importar agora"}
        </button>
        {!podeImportar && (
          <span className="sub" style={{ marginLeft: 10 }}>
            Somente a Comissão de Horários pode importar.
          </span>
        )}

        {resultado && (
          <div className="aviso-box" style={{ marginTop: 14, background: "var(--ok-bg)", color: "var(--ok)" }}>
            Importação concluída: {resultado.registros} linhas lidas, {resultado.turmas} turmas, {resultado.docentes} docentes,{" "}
            {resultado.inconsistencias} inconsistências detectadas.
          </div>
        )}
        {erroImportacao && (
          <div className="erro-box" style={{ marginTop: 14 }}>
            <b>{erroImportacao.message}</b>
            {erroImportacao.detalhes.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
        )}
      </div>

      <div className="panel">
        <h3>Histórico</h3>
        <table>
          <thead>
            <tr>
              <th>Quando</th>
              <th>Fonte</th>
              <th>Linhas</th>
              <th>Status</th>
              <th>Mensagem</th>
            </tr>
          </thead>
          <tbody>
            {dados.historico.map((h) => (
              <tr key={h.id}>
                <td>{quando(h.iniciadaEm)}</td>
                <td>{h.fonte}</td>
                <td>{h.registrosLidos}</td>
                <td>
                  <Badge tipo={BADGE[h.status]}>{h.status === "sucesso" ? "Sucesso" : h.status === "erro" ? "Erro" : "Em andamento"}</Badge>
                </td>
                <td>{h.mensagemErro || "—"}</td>
              </tr>
            ))}
            {dados.historico.length === 0 && (
              <tr>
                <td colSpan={5} style={{ color: "var(--muted)" }}>
                  Nenhuma importação realizada ainda.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
