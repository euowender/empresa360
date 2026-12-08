// Períodos e comparativos do dashboard (JS puro).

function iso(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Intervalo dos últimos N dias terminando hoje (inclusive). */
export function rangeForDays(dias, hoje = new Date()) {
  const ate = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const de = new Date(ate);
  de.setDate(de.getDate() - (dias - 1));
  return { de: iso(de), ate: iso(ate) };
}

/** Intervalo imediatamente anterior, com a mesma duração. */
export function previousRange(range) {
  const de = new Date(`${range.de}T00:00:00`);
  const ate = new Date(`${range.ate}T00:00:00`);
  const dias = Math.round((ate - de) / 86400000) + 1;
  const novoAte = new Date(de);
  novoAte.setDate(novoAte.getDate() - 1);
  const novoDe = new Date(novoAte);
  novoDe.setDate(novoDe.getDate() - (dias - 1));
  return { de: iso(novoDe), ate: iso(novoAte) };
}

/** Variação percentual de atual vs anterior. null quando não dá para comparar. */
export function variacaoPercentual(atual, anterior) {
  const a = Number(atual);
  const b = Number(anterior);
  if (Number.isNaN(a) || Number.isNaN(b) || b === 0) return null;
  return ((a - b) / Math.abs(b)) * 100;
}

/** Texto da variação: "+12,5%" / "-3,0%" / "—". */
export function formatVariacao(v) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '—';
  const n = Number(v);
  const sinal = n > 0 ? '+' : '';
  return `${sinal}${n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

/** Soma um campo numérico de uma lista de pontos. */
export function sumField(rows, campo) {
  return (rows || []).reduce((acc, r) => acc + (Number(r?.[campo]) || 0), 0);
}
