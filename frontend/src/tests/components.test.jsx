import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorAlert, Pagination, StatusBadge } from '../components/ui.jsx';
import { Sidebar } from '../components/Layout.jsx';
import { ProtectedRoute } from '../components/ProtectedRoute.jsx';
import { AuthProvider } from '../auth/AuthContext.jsx';
import { Login } from '../pages/Login.jsx';
import { MovimentacaoForm } from '../pages/Produtos.jsx';
import { rotuloPeriodo } from '../pages/Dashboard.jsx';
import { saveSession } from '../api/client.js';

function mockFetchJson(body, status = 200) {
  return vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  }));
}

describe('componentes de UI', () => {
  it('StatusBadge mostra o rótulo em pt-BR', () => {
    render(<StatusBadge status="FATURADO" />);
    expect(screen.getByText('Faturado')).toBeInTheDocument();
  });

  it('ErrorAlert exibe mensagem e erros de campo', () => {
    render(<ErrorAlert error={{ message: 'Falhou.', fieldErrors: [{ campo: 'nome', mensagem: 'obrigatório' }] }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Falhou.');
    expect(screen.getByRole('alert')).toHaveTextContent('nome');
    expect(screen.getByRole('alert')).toHaveTextContent('obrigatório');
  });

  it('Pagination navega entre páginas e desabilita nos extremos', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Pagination page={0} totalPages={3} totalElements={25} onChange={onChange} />);
    expect(screen.getByRole('button', { name: /Anterior/ })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /Próxima/ }));
    expect(onChange).toHaveBeenCalledWith(1);
    expect(screen.getByText(/Página 1 de 3/)).toBeInTheDocument();
  });

  it('rotuloPeriodo formata mês e dia', () => {
    expect(rotuloPeriodo('2026-12')).toBe('dez/26');
    expect(rotuloPeriodo('2026-12-08')).toBe('08/12');
  });
});

describe('Sidebar respeita papéis', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('VENDEDOR não vê Usuários/Auditoria/Financeiro', async () => {
    saveSession('tok', { id: 3, nome: 'Vini', email: 'v@e.local', papel: 'VENDEDOR' });
    vi.stubGlobal('fetch', mockFetchJson({ id: 3, nome: 'Vini', email: 'v@e.local', papel: 'VENDEDOR' }));
    render(
      <MemoryRouter>
        <AuthProvider>
          <Sidebar open onNavigate={() => {}} />
        </AuthProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText('Pedidos')).toBeInTheDocument());
    expect(screen.queryByText('Usuários')).not.toBeInTheDocument();
    expect(screen.queryByText('Auditoria')).not.toBeInTheDocument();
    expect(screen.queryByText('Financeiro')).not.toBeInTheDocument();
  });

  it('ADMIN vê todos os itens', async () => {
    saveSession('tok', { id: 1, nome: 'Ana', email: 'a@e.local', papel: 'ADMIN' });
    vi.stubGlobal('fetch', mockFetchJson({ id: 1, nome: 'Ana', email: 'a@e.local', papel: 'ADMIN' }));
    render(
      <MemoryRouter>
        <AuthProvider>
          <Sidebar open onNavigate={() => {}} />
        </AuthProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText('Usuários')).toBeInTheDocument());
    expect(screen.getByText('Auditoria')).toBeInTheDocument();
    expect(screen.getByText('Financeiro')).toBeInTheDocument();
  });
});

describe('ProtectedRoute', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('sem sessão redireciona para /login', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<div>Tela de login</div>} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <div>Área logada</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText('Tela de login')).toBeInTheDocument());
  });

  it('papel sem acesso vê "Acesso restrito"', async () => {
    saveSession('tok', { id: 3, nome: 'Vini', email: 'v@e.local', papel: 'VENDEDOR' });
    vi.stubGlobal('fetch', mockFetchJson({ id: 3, nome: 'Vini', email: 'v@e.local', papel: 'VENDEDOR' }));
    render(
      <MemoryRouter>
        <AuthProvider>
          <ProtectedRoute roles={['ADMIN']}>
            <div>Só admin</div>
          </ProtectedRoute>
        </AuthProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText('Acesso restrito')).toBeInTheDocument());
    expect(screen.queryByText('Só admin')).not.toBeInTheDocument();
  });
});

describe('Login', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('valida e-mail e senha antes de enviar', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthProvider>
          <Login />
        </AuthProvider>
      </MemoryRouter>,
    );
    await user.type(screen.getByLabelText(/E-mail/), 'invalido');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByText('Informe um e-mail válido.')).toBeInTheDocument();
    expect(screen.getByText('Informe sua senha.')).toBeInTheDocument();
  });

  it('401 mostra erro amigável de credenciais', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', mockFetchJson({ title: 'Unauthorized' }, 401));
    render(
      <MemoryRouter>
        <AuthProvider>
          <Login />
        </AuthProvider>
      </MemoryRouter>,
    );
    await user.type(screen.getByLabelText(/E-mail/), 'a@b.com');
    await user.type(screen.getByLabelText(/Senha/), 'errada');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(screen.getByText(/E-mail ou senha incorretos/)).toBeInTheDocument());
  });

  it('login com sucesso guarda o token e navega para o dashboard', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      mockFetchJson({ token: 'jwt-abc', tipo: 'Bearer', usuario: { id: 1, nome: 'Ana', email: 'a@b.com', papel: 'ADMIN' } }),
    );
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={<div>Dashboard logado</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );
    await user.type(screen.getByLabelText(/E-mail/), 'a@b.com');
    await user.type(screen.getByLabelText(/Senha/), 'admin123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(screen.getByText('Dashboard logado')).toBeInTheDocument());
    expect(localStorage.getItem('empresa360_token')).toBe('jwt-abc');
  });
});

describe('MovimentacaoForm', () => {
  afterEach(() => vi.restoreAllMocks());

  it('ENTRADA sem custo mostra erro de validação', async () => {
    const user = userEvent.setup();
    render(<MovimentacaoForm produto={{ id: 1, nome: 'Teclado', estoqueAtual: 5, unidade: 'UN' }} onDone={() => {}} onCancel={() => {}} />);
    await user.type(screen.getByLabelText(/Quantidade/), '10');
    await user.click(screen.getByRole('button', { name: /Registrar movimentação/ }));
    expect(screen.getByText(/custo unitário é obrigatório/)).toBeInTheDocument();
  });

  it('ENTRADA válida chama a API com custo', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetchJson({ id: 9 }, 201);
    vi.stubGlobal('fetch', fetchMock);
    const onDone = vi.fn();
    render(<MovimentacaoForm produto={{ id: 1, nome: 'Teclado', estoqueAtual: 5, unidade: 'UN' }} onDone={onDone} onCancel={() => {}} />);
    await user.type(screen.getByLabelText(/Quantidade/), '10');
    // Campo com máscara de moeda: dígitos são centavos ("4250" -> 42,50).
    await user.type(screen.getByLabelText(/Custo unitário/), '4250');
    await user.click(screen.getByRole('button', { name: /Registrar movimentação/ }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/produtos/1/movimentacoes');
    expect(JSON.parse(opts.body)).toMatchObject({ tipo: 'ENTRADA', quantidade: 10, custoUnitario: 42.5 });
  });
});
