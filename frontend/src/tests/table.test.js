import { describe, expect, it } from 'vitest';
import { filterRows, normalizeText, paginateClient, sortParam, sortRows, toggleSort } from '../utils/table.js';

describe('normalizeText / filterRows', () => {
  it('remove acentos e caixa', () => {
    expect(normalizeText('  João ÁÉÍ ')).toBe('joao aei');
  });
  it('busca sem acento encontra com acento', () => {
    const rows = [{ nome: 'João Silva' }, { nome: 'Maria' }];
    expect(filterRows(rows, 'joao', ['nome'])).toHaveLength(1);
    expect(filterRows(rows, '', ['nome'])).toHaveLength(2);
  });
  it('aceita função acessora e múltiplos campos', () => {
    const rows = [{ cliente: { nome: 'Ana' }, numero: 10 }, { cliente: { nome: 'Beto' }, numero: 20 }];
    expect(filterRows(rows, '20', [(r) => r.cliente.nome, 'numero'])).toHaveLength(1);
  });
});

describe('sortRows / toggleSort / sortParam', () => {
  const rows = [
    { nome: 'Beto', total: 30 },
    { nome: 'Ana', total: 100 },
    { nome: 'Cida', total: 5 },
  ];
  it('ordena texto crescente e número decrescente', () => {
    expect(sortRows(rows, 'nome', 'asc').map((r) => r.nome)).toEqual(['Ana', 'Beto', 'Cida']);
    expect(sortRows(rows, 'total', 'desc').map((r) => r.total)).toEqual([100, 30, 5]);
  });
  it('não altera a lista original e joga vazios para o fim', () => {
    const comVazio = [{ v: 2 }, { v: null }, { v: 1 }];
    expect(sortRows(comVazio, 'v', 'asc').map((r) => r.v)).toEqual([1, 2, null]);
    expect(comVazio[0].v).toBe(2);
  });
  it('toggleSort alterna direção e troca de coluna', () => {
    expect(toggleSort(null, 'nome')).toEqual({ chave: 'nome', dir: 'asc' });
    expect(toggleSort({ chave: 'nome', dir: 'asc' }, 'nome')).toEqual({ chave: 'nome', dir: 'desc' });
    expect(toggleSort({ chave: 'nome', dir: 'desc' }, 'total')).toEqual({ chave: 'total', dir: 'asc' });
  });
  it('sortParam monta o parâmetro do Spring', () => {
    expect(sortParam({ chave: 'nome', dir: 'desc' }, 'x')).toBe('nome,desc');
    expect(sortParam(null, 'nome,asc')).toBe('nome,asc');
  });
});

describe('paginateClient', () => {
  it('pagina e limita a página ao intervalo válido', () => {
    const rows = Array.from({ length: 25 }, (_, i) => i + 1);
    const p = paginateClient(rows, 1, 10);
    expect(p.content).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    expect(p.totalPages).toBe(3);
    expect(paginateClient(rows, 99, 10).page).toBe(2);
    expect(paginateClient([], 0, 10)).toEqual({ content: [], page: 0, totalPages: 1, totalElements: 0 });
  });
});
