// Utilitários de tabela em JS puro: busca, ordenação e paginação no cliente.

/** Remove acentos e baixa a caixa para busca tolerante ("joao" acha "João"). */
export function normalizeText(v) {
  return String(v ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

/** Filtra linhas por termo em qualquer um dos campos informados. */
export function filterRows(rows, termo, campos) {
  const t = normalizeText(termo);
  if (!t) return rows || [];
  return (rows || []).filter((row) =>
    campos.some((campo) => {
      const v = typeof campo === 'function' ? campo(row) : row?.[campo];
      return normalizeText(v).includes(t);
    }),
  );
}

function compareValues(a, b) {
  const na = Number(a);
  const nb = Number(b);
  const aNum = a !== null && a !== undefined && a !== '' && !Number.isNaN(na);
  const bNum = b !== null && b !== undefined && b !== '' && !Number.isNaN(nb);
  if (aNum && bNum) return na - nb;
  return normalizeText(a).localeCompare(normalizeText(b), 'pt-BR');
}

/** Ordena (cópia) por chave ou função acessora. dir: 'asc' | 'desc'. */
export function sortRows(rows, chave, dir = 'asc') {
  if (!chave) return [...(rows || [])];
  const get = typeof chave === 'function' ? chave : (r) => r?.[chave];
  const fator = dir === 'desc' ? -1 : 1;
  return [...(rows || [])].sort((a, b) => {
    const va = get(a);
    const vb = get(b);
    if (va === null || va === undefined || va === '') return 1;
    if (vb === null || vb === undefined || vb === '') return -1;
    return compareValues(va, vb) * fator;
  });
}

/** Alterna a ordenação ao clicar na coluna: asc → desc → asc (troca de coluna recomeça em asc). */
export function toggleSort(atual, chave) {
  if (!atual || atual.chave !== chave) return { chave, dir: 'asc' };
  return { chave, dir: atual.dir === 'asc' ? 'desc' : 'asc' };
}

/** Monta o parâmetro sort do Spring a partir do estado de ordenação. */
export function sortParam(sort, padrao) {
  if (!sort?.chave) return padrao;
  return `${sort.chave},${sort.dir}`;
}

/** Pagina uma lista já filtrada/ordenada no cliente. */
export function paginateClient(rows, page, size) {
  const total = (rows || []).length;
  const totalPages = Math.max(1, Math.ceil(total / size));
  const pagina = Math.min(Math.max(page, 0), totalPages - 1);
  return {
    content: (rows || []).slice(pagina * size, pagina * size + size),
    page: pagina,
    totalPages,
    totalElements: total,
  };
}
