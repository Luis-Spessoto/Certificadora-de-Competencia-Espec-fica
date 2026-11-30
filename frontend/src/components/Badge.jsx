// Badge colorido de status: "ok" (verde), "warn" (laranja) ou "bad" (vermelho)
const CORES = {
  ok: { bg: "var(--ok-bg)", cor: "var(--ok)" },
  warn: { bg: "var(--warn-bg)", cor: "var(--warn)" },
  bad: { bg: "var(--bad-bg)", cor: "var(--bad)" },
};

export default function Badge({ tipo, children }) {
  const { bg, cor } = CORES[tipo] || CORES.ok;
  return (
    <span
      style={{
        background: bg,
        color: cor,
        padding: "3px 9px",
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 600,
      }}
    >
      {children}
    </span>
  );
}
