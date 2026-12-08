// Exportação CSV em JavaScript puro (sem dependência).
// Usa ";" como separador e BOM UTF-8 para abrir certo no Excel em pt-BR.

export function escapeCsvCell(valor) {
  if (valor === null || valor === undefined) return '';
  const texto = String(valor);
  if (/[";\n\r]/.test(texto)) return `"${texto.replace(/"/g, '""')}"`;
  return texto;
}

/**
 * Monta o conteúdo CSV.
 * columns: [{ header, value: (row) => valor }] — value pode ser função ou chave.
 */
export function buildCsv(columns, rows) {
  const linha = (cells) => cells.map(escapeCsvCell).join(';');
  const header = linha(columns.map((c) => c.header));
  const body = (rows || []).map((row) =>
    linha(
      columns.map((c) => {
        const v = typeof c.value === 'function' ? c.value(row) : row?.[c.value];
        return v === null || v === undefined ? '' : v;
      }),
    ),
  );
  return [header, ...body].join('\r\n');
}

/** Dispara o download do CSV no navegador. Retorna o conteúdo gerado. */
export function downloadCsv(filename, content) {
  const blob = new Blob(['\ufeff' + content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return content;
}

/** Atalho: monta e baixa o CSV. Retorna a quantidade de linhas exportadas. */
export function exportCsv(filename, columns, rows) {
  const content = buildCsv(columns, rows);
  downloadCsv(filename, content);
  return (rows || []).length;
}

/** Nome de arquivo com data: "clientes-2026-12-08.csv". */
export function csvFilename(base, hoje = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const data = `${hoje.getFullYear()}-${pad(hoje.getMonth() + 1)}-${pad(hoje.getDate())}`;
  return `${base}-${data}.csv`;
}

/**
 * Busca todas as páginas de um endpoint paginado (Spring Page) respeitando
 * os filtros já embutidos no pathBuilder(page) => caminho.
 */
export async function fetchAllPages(pathBuilder, get, pageSize = 100) {
  const todos = [];
  let page = 0;
  // Trava de segurança: no máximo 50 páginas (5.000 registros).
  while (page < 50) {
    const data = await get(pathBuilder(page, pageSize));
    const content = Array.isArray(data) ? data : data?.content || [];
    todos.push(...content);
    const totalPages = Array.isArray(data) ? 1 : data?.totalPages ?? 1;
    if (page >= totalPages - 1 || content.length === 0) break;
    page += 1;
  }
  return todos;
}
