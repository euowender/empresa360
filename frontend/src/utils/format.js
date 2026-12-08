// Formatação pt-BR: moeda, datas e documentos.

const moedaFmt = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatMoeda(valor) {
  const n = Number(valor);
  if (valor === null || valor === undefined || Number.isNaN(n)) return '—';
  return moedaFmt.format(n);
}

/** Converte 'yyyy-MM-dd' ou timestamp ISO para 'dd/MM/yyyy'. */
export function formatData(valor) {
  if (!valor) return '—';
  const m = String(valor).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '—';
  return `${m[3]}/${m[2]}/${m[1]}`;
}

/** Converte timestamp ISO para 'dd/MM/yyyy HH:mm'. */
export function formatDataHora(valor) {
  if (!valor) return '—';
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return formatData(valor);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Data de hoje em ISO 'yyyy-MM-dd' (para inputs type=date). */
export function hojeISO() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Aplica máscara visual de CPF (000.000.000-00) ou CNPJ (00.000.000/0000-00). */
export function formatDocumento(doc) {
  const d = String(doc || '').replace(/\D/g, '');
  if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  return d || '—';
}

/** Máscara progressiva enquanto digita (CPF ou CNPJ conforme o tamanho). */
export function maskDocumento(valor) {
  const d = String(valor || '').replace(/\D/g, '').slice(0, 14);
  if (d.length <= 11) {
    return d
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
  return d
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
}

/** Rótulos amigáveis dos status do domínio. */
export const STATUS_LABELS = {
  RASCUNHO: 'Rascunho',
  CONFIRMADO: 'Confirmado',
  FATURADO: 'Faturado',
  ENTREGUE: 'Entregue',
  CANCELADO: 'Cancelado',
  ENVIADA: 'Enviada',
  RECEBIDA: 'Recebida',
  CANCELADA: 'Cancelada',
  ABERTA: 'Aberta',
  VENCIDA: 'Vencida',
  PAGA: 'Paga',
  ENTRADA: 'Entrada',
  SAIDA: 'Saída',
  AJUSTE: 'Ajuste',
};

export function statusLabel(status) {
  return STATUS_LABELS[status] || status || '—';
}

export const PAPEL_LABELS = {
  ADMIN: 'Administrador',
  FINANCEIRO: 'Financeiro',
  VENDEDOR: 'Vendedor',
  ESTOQUE: 'Estoque',
};
