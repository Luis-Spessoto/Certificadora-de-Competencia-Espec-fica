import { useCallback, useEffect, useState } from "react";

// Busca dados ao abrir a tela (e sempre que "deps" mudar).
// Devolve: dados, erro, carregando e uma função "recarregar" (botão "Tentar novamente").
export function useFetch(buscar, deps = []) {
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let cancelado = false; // evita atualizar a tela se ela já mudou de assunto
    setCarregando(true);
    setErro("");
    buscar()
      .then((resultado) => {
        if (!cancelado) setDados(resultado);
      })
      .catch((e) => {
        if (!cancelado) setErro(e.message || "Erro inesperado.");
      })
      .finally(() => {
        if (!cancelado) setCarregando(false);
      });
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tentativa]);

  const recarregar = useCallback(() => setTentativa((t) => t + 1), []);
  return { dados, erro, carregando, recarregar };
}
