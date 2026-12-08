// Máscaras de entrada em JavaScript puro: telefone, CEP e moeda.

export function onlyDigitsMask(v) {
  return String(v || '').replace(/\D/g, '');
}

/** Telefone BR progressivo: (11) 9999-9999 ou (11) 99999-9999. */
export function maskTelefone(valor) {
  const d = onlyDigitsMask(valor).slice(0, 11);
  if (d.length === 0) return '';
  if (d.length <= 2) return `(${d}`;
  const ddd = d.slice(0, 2);
  const resto = d.slice(2);
  if (resto.length <= 4) return `(${ddd}) ${resto}`;
  if (d.length <= 10) return `(${ddd}) ${resto.slice(0, 4)}-${resto.slice(4)}`;
  return `(${ddd}) ${resto.slice(0, 5)}-${resto.slice(5)}`;
}

/** CEP progressivo: 00000-000. */
export function maskCep(valor) {
  const d = onlyDigitsMask(valor).slice(0, 8);
  if (d.length <= 5) return d;
  return `${d.slice(0, 5)}-${d.slice(5)}`;
}

/**
 * Máscara de moeda enquanto digita: trata os dígitos como centavos.
 * "123456" -> "1.234,56". Retorna '' para entrada vazia.
 */
export function maskMoedaInput(valor) {
  const d = onlyDigitsMask(valor).replace(/^0+(?=\d)/, '');
  if (!d) return '';
  const numero = Number(d) / 100;
  return numero.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Converte o texto mascarado de moeda ("1.234,56") para número (1234.56). */
export function parseMoedaInput(valor) {
  if (valor === null || valor === undefined || valor === '') return NaN;
  if (typeof valor === 'number') return valor;
  const limpo = String(valor).replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
  const n = Number(limpo);
  return Number.isNaN(n) ? NaN : n;
}

/** Formata um número para o campo de moeda mascarado (sem "R$"). */
export function moedaParaInput(valor) {
  const n = Number(valor);
  if (valor === null || valor === undefined || valor === '' || Number.isNaN(n)) return '';
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
