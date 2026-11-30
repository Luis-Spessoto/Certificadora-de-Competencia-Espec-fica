// Card de indicador do Painel. Ex.: <Card rotulo="DOCENTES ATIVOS" valor={11} nota="12 cadastrados" />
export default function Card({ rotulo, valor, nota, cor }) {
  return (
    <div className="stat">
      <div className="lbl">{rotulo}</div>
      <div className="num" style={cor ? { color: cor } : undefined}>
        {valor}
      </div>
      {nota && <div className="note">{nota}</div>}
    </div>
  );
}
