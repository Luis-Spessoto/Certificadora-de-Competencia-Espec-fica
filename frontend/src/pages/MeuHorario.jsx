import { getMe } from "../api/horarios";
import Estado from "../components/Estado";
import { useFetch } from "../hooks/useFetch";
import DocenteDetalhe from "./DocenteDetalhe";

// Tela do docente: mostra só a própria carga horária e a própria grade.
// Busca o usuário no backend (e não no navegador) para pegar o vínculo mais recente.
export default function MeuHorario() {
  const { dados: eu, erro, carregando, recarregar } = useFetch(() => getMe(), []);

  if (erro || !eu) return <Estado carregando={carregando} erro={erro} onTentarNovamente={recarregar} />;

  if (!eu.docenteId) {
    return (
      <div className="aviso-box" style={{ maxWidth: 520 }}>
        <b style={{ display: "block", marginBottom: 4 }}>Sua conta ainda não está ligada a um docente.</b>
        A Comissão de Horários precisa fazer esse vínculo na tela Usuários. Depois disso, atualize esta página.
      </div>
    );
  }
  return <DocenteDetalhe idFixo={eu.docenteId} />;
}
