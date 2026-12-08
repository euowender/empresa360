import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';
import { saveSession } from '../api/client.js';

// Smoke: a árvore inteira do app monta sem erros de renderização.
describe('smoke do app', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('sem sessão, abre na tela de login', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, text: async () => '{}' })));
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument());
    expect(screen.getByText('Empresa360')).toBeInTheDocument();
  });

  it('com sessão ADMIN, monta layout + dashboard com dados da API', async () => {
    saveSession('tok', { id: 1, nome: 'Ana Admin', email: 'admin@empresa360.local', papel: 'ADMIN' });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) => {
        const respostas = {
          '/api/auth/eu': { id: 1, nome: 'Ana Admin', email: 'admin@empresa360.local', papel: 'ADMIN' },
          '/api/dashboard/resumo': {
            vendasMes: 15000,
            pedidosMes: 12,
            ticketMedio: 1250,
            contasReceberAbertas: 3000,
            contasPagarAbertas: 900,
            produtosAbaixoMinimo: 2,
            totalClientes: 20,
            totalProdutos: 35,
          },
        };
        const corpo =
          respostas[url] ??
          (String(url).includes('fluxo-caixa')
            ? { realizado: [], previsto: [] }
            : String(url).includes('vendas-por-periodo')
              ? [{ periodo: '2026-12-01', totalVendas: 15000, quantidadePedidos: 12 }]
              : []);
        return { ok: true, status: 200, text: async () => JSON.stringify(corpo) };
      }),
    );
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText('Vendas (30 dias)')).toBeInTheDocument());
    expect(screen.getAllByText(/15\.000,00/).length).toBeGreaterThan(0);
    expect(screen.getByText('Produtos abaixo do mínimo')).toBeInTheDocument();
    // Menu completo do ADMIN
    expect(screen.getByText('Usuários')).toBeInTheDocument();
    expect(screen.getByText('Auditoria')).toBeInTheDocument();
  });
});
