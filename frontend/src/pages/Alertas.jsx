import { useState } from "react";
import { getInconsistencias } from "../api/horarios";
import Estado from "../components/Estado";
import { useFetch } from "../hooks/useFetch";

// Cor do cartão e ícone conforme a severidade calculada pelo backend.
const CLASSE = { alta: "a-bad", media: "a-warn", baixa: "a-info" };
const ICONE = { alta: "🔴", media: "🟠", baixa: "🔵" };

// Tela "Inconsistências".
export default function Alertas() {
  const { dados, erro, carregando, recarregar } = useFetch(() => getInconsistencias(), []);
  const [severidade, setSeveridade] = useState("");

  if (erro || !dados) return <Estado carregando={carregando} erro={erro} onTentarNovamente={recarregar} />;

  const lista = dados.inconsistencias.filter((i) => !severidade || i.severidade === severidade);

  return (
    <div>
      <h2>Inconsistências</h2>
      <div className="sub">
        Situações que exigem atenção da Comissão · {dados.ano} · {dados.inconsistencias.length} no total
      </div>

      <div className="toolbar">
        <select value={severidade} onChange={(e) => setSeveridade(e.target.value)}>
          <option value="">Todas as severidades</option>
          <option value="alta">Alta (conflitos)</option>
          <option value="media">Média (abaixo da meta)</option>
          <option value="baixa">Baixa (acima da meta)</option>
        </select>
      </div>

      {lista.length === 0 && <p className="sub">Nenhuma inconsistência encontrada.</p>}
      {lista.map((i) => (
        <div className={`alert ${CLASSE[i.severidade]}`} key={i.id}>
          <span>{ICONE[i.severidade]}</span>
          <div className="txt">
            <b>{i.titulo}</b>
            <span>{i.descricao}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
