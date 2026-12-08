import { describe, expect, it, vi } from 'vitest';
import { buildCsv, csvFilename, escapeCsvCell, exportCsv, fetchAllPages } from '../utils/csv.js';

describe('csv', () => {
  it('escapa células com separador, aspas e quebra de linha', () => {
    expect(escapeCsvCell('a;b')).toBe('"a;b"');
    expect(escapeCsvCell('disse "oi"')).toBe('"disse ""oi"""');
    expect(escapeCsvCell('linha1\nlinha2')).toBe('"linha1\nlinha2"');
    expect(escapeCsvCell('simples')).toBe('simples');
    expect(escapeCsvCell(null)).toBe('');
    expect(escapeCsvCell(0)).toBe('0');
  });

  it('monta CSV com cabeçalho e linhas (chave e função)', () => {
    const csv = buildCsv(
      [
        { header: 'Nome', value: 'nome' },
        { header: 'Total', value: (r) => r.valor * 2 },
      ],
      [
        { nome: 'Ana', valor: 10 },
        { nome: 'Beto; Silva', valor: 5 },
      ],
    );
    expect(csv).toBe('Nome;Total\r\nAna;20\r\n"Beto; Silva";10');
  });

  it('lista vazia gera só o cabeçalho', () => {
    expect(buildCsv([{ header: 'Nome', value: 'nome' }], [])).toBe('Nome');
  });

  it('nome de arquivo inclui a data', () => {
    expect(csvFilename('clientes', new Date(2026, 11, 8))).toBe('clientes-2026-12-08.csv');
  });

  it('exportCsv baixa o arquivo e retorna a contagem', () => {
    const click = vi.fn();
    const createObjectURL = vi.fn(() => 'blob:fake');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
    const original = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      const el = original(tag);
      if (tag === 'a') el.click = click;
      return el;
    });
    const n = exportCsv('x.csv', [{ header: 'Nome', value: 'nome' }], [{ nome: 'Ana' }]);
    expect(n).toBe(1);
    expect(click).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:fake');
    vi.restoreAllMocks();
  });

  it('fetchAllPages percorre todas as páginas', async () => {
    const paginas = [
      { content: [1, 2], totalPages: 3 },
      { content: [3, 4], totalPages: 3 },
      { content: [5], totalPages: 3 },
    ];
    const get = vi.fn(async (path) => paginas[Number(path.split('=')[1])]);
    const todos = await fetchAllPages((pg) => `/x?page=${pg}`, get);
    expect(todos).toEqual([1, 2, 3, 4, 5]);
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('fetchAllPages aceita resposta em array puro', async () => {
    const todos = await fetchAllPages(() => '/x', async () => [1, 2]);
    expect(todos).toEqual([1, 2]);
  });
});
