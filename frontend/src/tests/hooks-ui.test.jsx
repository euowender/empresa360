import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts.js';
import { ThemeProvider, ThemeToggle, temaInicial } from '../components/Theme.jsx';
import { ToastProvider, useToast } from '../components/Toast.jsx';
import { BarChart, LineChart } from '../components/charts.jsx';
import { ExportCsvButton, PeriodoSelector, SortableTh } from '../components/ui.jsx';

describe('useDebouncedValue', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('só atualiza após o atraso e cancela valores intermediários', () => {
    const { result, rerender } = renderHook(({ v }) => useDebouncedValue(v, 300), { initialProps: { v: 'a' } });
    expect(result.current).toBe('a');
    rerender({ v: 'ab' });
    act(() => vi.advanceTimersByTime(100));
    expect(result.current).toBe('a');
    rerender({ v: 'abc' });
    act(() => vi.advanceTimersByTime(300));
    expect(result.current).toBe('abc');
  });
});

describe('useKeyboardShortcuts', () => {
  function Harness({ onNew }) {
    useKeyboardShortcuts({ onNew });
    return (
      <div>
        <input data-search-input aria-label="busca" />
        <input aria-label="outro campo" />
      </div>
    );
  }

  it('"/" foca a busca e "n" dispara novo registro', async () => {
    const user = userEvent.setup();
    const onNew = vi.fn();
    render(<Harness onNew={onNew} />);
    await user.keyboard('/');
    expect(screen.getByLabelText('busca')).toHaveFocus();
    screen.getByLabelText('busca').blur();
    await user.keyboard('n');
    expect(onNew).toHaveBeenCalledTimes(1);
  });

  it('ignora atalhos enquanto digita em um campo', async () => {
    const user = userEvent.setup();
    const onNew = vi.fn();
    render(<Harness onNew={onNew} />);
    await user.click(screen.getByLabelText('outro campo'));
    await user.keyboard('n');
    expect(onNew).not.toHaveBeenCalled();
    expect(screen.getByLabelText('outro campo')).toHaveValue('n');
  });
});

describe('tema', () => {
  beforeEach(() => localStorage.clear());

  it('temaInicial respeita o salvo e cai para claro sem preferência', () => {
    expect(temaInicial({ getItem: () => 'escuro' })).toBe('escuro');
    expect(temaInicial({ getItem: () => null })).toBe('claro');
    expect(temaInicial({ getItem: () => 'lixo' })).toBe('claro');
  });

  it('alterna, persiste em localStorage e reflete no documento', async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );
    await user.click(screen.getByRole('button', { name: /tema escuro/i }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('empresa360-tema')).toBe('escuro');
    await user.click(screen.getByRole('button', { name: /tema claro/i }));
    expect(document.documentElement.dataset.theme).toBe('light');
  });
});

describe('toasts', () => {
  function Harness() {
    const { toastSucesso, toastErro } = useToast();
    return (
      <div>
        <button onClick={() => toastSucesso('Salvo!')}>sucesso</button>
        <button onClick={() => toastErro('Falhou!')}>erro</button>
      </div>
    );
  }

  it('mostra sucesso e erro e fecha pelo botão', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <Harness />
      </ToastProvider>,
    );
    await user.click(screen.getByText('sucesso'));
    expect(screen.getByRole('status')).toHaveTextContent('Salvo!');
    await user.click(screen.getByText('erro'));
    expect(screen.getByRole('alert')).toHaveTextContent('Falhou!');
    await user.click(screen.getAllByRole('button', { name: 'Fechar aviso' })[0]);
    expect(screen.queryByText('Salvo!')).not.toBeInTheDocument();
  });
});

describe('gráficos interativos', () => {
  const barras = [
    { label: 'jan/26', values: [{ name: 'Vendas', value: 1000, color: '#1d4ed8' }] },
    { label: 'fev/26', values: [{ name: 'Vendas', value: 2000, color: '#1d4ed8' }] },
  ];

  it('BarChart: hover mostra tooltip e tabela acessível existe', async () => {
    const user = userEvent.setup();
    render(<BarChart data={barras} titulo="Vendas" />);
    expect(screen.getByText('Vendas — dados')).toBeInTheDocument();
    const barra = screen.getByRole('button', { name: /jan\/26, Vendas/ });
    await user.hover(barra);
    expect(screen.getAllByText(/jan\/26 · Vendas/).length).toBeGreaterThan(0);
    await user.unhover(barra);
  });

  it('BarChart: foco por teclado também ativa o tooltip', () => {
    render(<BarChart data={barras} titulo="Vendas" />);
    fireEvent.focus(screen.getByRole('button', { name: /fev\/26, Vendas/ }));
    expect(screen.getAllByText(/fev\/26 · Vendas/).length).toBeGreaterThan(0);
  });

  it('LineChart: ponto focável com aria-label de valor', () => {
    render(
      <LineChart
        titulo="Fluxo"
        series={[{ name: 'Saldo', color: '#1d4ed8', points: [{ label: 'jan/26', value: 500 }, { label: 'fev/26', value: 800 }] }]}
      />,
    );
    expect(screen.getByRole('button', { name: /jan\/26, Saldo/ })).toBeInTheDocument();
    expect(screen.getByText('Fluxo — dados')).toBeInTheDocument();
  });

  it('gráfico vazio mostra estado vazio', () => {
    render(<BarChart data={[]} />);
    expect(screen.getByText('Sem dados no período.')).toBeInTheDocument();
  });
});

describe('componentes de lista', () => {
  it('SortableTh expõe aria-sort e dispara onSort', async () => {
    const user = userEvent.setup();
    const onSort = vi.fn();
    render(
      <table>
        <thead>
          <tr>
            <SortableTh label="Nome" chave="nome" sort={{ chave: 'nome', dir: 'desc' }} onSort={onSort} />
          </tr>
        </thead>
      </table>,
    );
    expect(screen.getByRole('columnheader')).toHaveAttribute('aria-sort', 'descending');
    await user.click(screen.getByRole('button', { name: /Ordenar por Nome/ }));
    expect(onSort).toHaveBeenCalledWith('nome');
  });

  it('ExportCsvButton chama onExport e mostra estado ocupado', async () => {
    const user = userEvent.setup();
    const onExport = vi.fn();
    const { rerender } = render(<ExportCsvButton onExport={onExport} />);
    await user.click(screen.getByRole('button', { name: /Exportar lista atual/ }));
    expect(onExport).toHaveBeenCalled();
    rerender(<ExportCsvButton onExport={onExport} busy />);
    expect(screen.getByRole('button', { name: /Exportar lista atual/ })).toBeDisabled();
    expect(screen.getByText('Exportando…')).toBeInTheDocument();
  });

  it('PeriodoSelector marca o período ativo e troca ao clicar', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<PeriodoSelector dias={30} onChange={onChange} />);
    expect(screen.getByRole('button', { name: '30 dias' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: '90 dias' }));
    expect(onChange).toHaveBeenCalledWith(90);
  });
});
