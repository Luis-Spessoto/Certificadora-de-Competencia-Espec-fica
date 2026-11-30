// Funções e constantes de apoio usadas em várias telas.

// 5.6 -> "5,6" (formato brasileiro)
export const fmt = (n) => Number(n).toFixed(1).replace(".", ",");

// Status que o backend calcula para cada docente -> aparência do selo (Badge).
export const STATUS = {
  abaixo: { tipo: "bad", texto: "Abaixo" },
  dentro: { tipo: "ok", texto: "Dentro" },
  acima: { tipo: "warn", texto: "Acima" },
};
