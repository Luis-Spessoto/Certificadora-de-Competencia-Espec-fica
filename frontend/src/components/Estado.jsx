// Mostra "Carregando..." ou a mensagem de erro com o botão "Tentar novamente".
// Não mostra nada quando está tudo certo.
export default function Estado({ carregando, erro, onTentarNovamente }) {
  if (erro) {
    return (
      <div className="erro-box">
        <b>Não foi possível carregar os dados.</b>
        <span>{erro}</span>
        {onTentarNovamente && (
          <button className="action" onClick={onTentarNovamente}>
            Tentar novamente
          </button>
        )}
      </div>
    );
  }
  if (carregando) return <p className="sub">Carregando...</p>;
  return null;
}
