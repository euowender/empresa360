import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiPost = vi.fn();

vi.mock('../api/client.js', () => ({
  api: { get: vi.fn(async () => ({})), post: (...args) => apiPost(...args) },
  getToken: () => null,
  getSavedUser: () => null,
  saveSession: vi.fn(),
  clearSession: vi.fn(),
  setOnUnauthorized: vi.fn(),
}));

vi.mock('qrcode', () => ({
  default: { toDataURL: vi.fn(async () => 'data:image/png;base64,QRTESTE') },
}));

import { AuthProvider } from '../auth/AuthContext.jsx';
import { Login } from '../pages/Login.jsx';
import { Cadastro } from '../pages/Cadastro.jsx';
import { Configurar2fa } from '../pages/Configurar2fa.jsx';
import { Verificar2fa } from '../pages/Verificar2fa.jsx';

function montar(rotaInicial) {
  return render(
    <MemoryRouter initialEntries={[rotaInicial]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/cadastro" element={<Cadastro />} />
          <Route path="/configurar-2fa" element={<Configurar2fa />} />
          <Route path="/verificar-2fa" element={<Verificar2fa />} />
          <Route path="/" element={<p>Área logada</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('login limpo e cadastro', () => {
  beforeEach(() => {
    apiPost.mockReset();
    localStorage.clear();
  });

  it('tela de login abre vazia, sem contas de demonstração e com link Criar conta', () => {
    montar('/login');
    expect(screen.getByLabelText(/E-mail/)).toHaveValue('');
    expect(screen.getByLabelText(/Senha/)).toHaveValue('');
    expect(screen.queryByText(/demonstração/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/admin123/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Criar conta' })).toBeInTheDocument();
  });

  it('login com 2FA ativo leva à tela de verificação', async () => {
    apiPost.mockResolvedValue({ token: null, requer2fa: true, requerConfigurar2fa: false, desafioToken: 'desafio-1' });
    const user = userEvent.setup();
    montar('/login');
    await user.type(screen.getByLabelText(/E-mail/), 'ana@empresa.com');
    await user.type(screen.getByLabelText(/Senha/), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText('Confirme seu acesso')).toBeInTheDocument();
    expect(apiPost).toHaveBeenCalledWith('/auth/login', { email: 'ana@empresa.com', senha: 'senha123' });
    // Desafio nunca vai para o localStorage.
    expect(localStorage.getItem('empresa360_token')).toBeNull();
  });

  it('login sem 2FA configurado leva à tela de configuração', async () => {
    apiPost.mockResolvedValue({ token: null, requer2fa: false, requerConfigurar2fa: true, desafioToken: 'desafio-2' });
    apiPost.mockResolvedValueOnce({ token: null, requer2fa: false, requerConfigurar2fa: true, desafioToken: 'desafio-2' })
      .mockResolvedValueOnce({ secret: 'JBSWY3DPEHPK3PXP', otpauthUrl: 'otpauth://totp/Empresa360:ana@empresa.com?secret=JBSWY3DPEHPK3PXP' });
    const user = userEvent.setup();
    montar('/login');
    await user.type(screen.getByLabelText(/E-mail/), 'ana@empresa.com');
    await user.type(screen.getByLabelText(/Senha/), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText('Verificação em duas etapas')).toBeInTheDocument();
  });

  it('cadastro valida senhas diferentes sem chamar a API', async () => {
    const user = userEvent.setup();
    montar('/cadastro');
    await user.type(screen.getByLabelText(/Nome/), 'Ana');
    await user.type(screen.getByLabelText(/E-mail/), 'ana@empresa.com');
    await user.type(screen.getByLabelText(/^Senha/), 'senha123');
    await user.type(screen.getByLabelText(/Confirmar senha/), 'outra123');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(await screen.findByText('As senhas não conferem.')).toBeInTheDocument();
    expect(apiPost).not.toHaveBeenCalled();
  });

  it('cadastro com e-mail duplicado mostra erro amigável no campo', async () => {
    apiPost.mockRejectedValue(Object.assign(new Error('Já existe uma conta com este e-mail.'), { status: 409 }));
    const user = userEvent.setup();
    montar('/cadastro');
    await user.type(screen.getByLabelText(/Nome/), 'Ana');
    await user.type(screen.getByLabelText(/E-mail/), 'ana@empresa.com');
    await user.type(screen.getByLabelText(/^Senha/), 'senha123');
    await user.type(screen.getByLabelText(/Confirmar senha/), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(await screen.findByText('Já existe uma conta com este e-mail.')).toBeInTheDocument();
  });

  it('cadastro válido segue para configurar o 2FA com QR e chave manual', async () => {
    apiPost
      .mockResolvedValueOnce({ usuario: { id: 9, nome: 'Ana', email: 'ana@empresa.com', papel: 'ADMIN' }, requerConfigurar2fa: true, desafioToken: 'desafio-3' })
      .mockResolvedValueOnce({ secret: 'JBSWY3DPEHPK3PXP', otpauthUrl: 'otpauth://totp/Empresa360:ana@empresa.com?secret=JBSWY3DPEHPK3PXP' });
    const user = userEvent.setup();
    montar('/cadastro');
    await user.type(screen.getByLabelText(/Nome/), 'Ana');
    await user.type(screen.getByLabelText(/E-mail/), 'ana@empresa.com');
    await user.type(screen.getByLabelText(/^Senha/), 'senha123');
    await user.type(screen.getByLabelText(/Confirmar senha/), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(await screen.findByText('Verificação em duas etapas')).toBeInTheDocument();
    expect(await screen.findByAltText(/QR code/)).toBeInTheDocument();
    expect(screen.getByText('JBSW Y3DP EHPK 3PXP')).toBeInTheDocument();
    expect(apiPost).toHaveBeenCalledWith('/auth/registro', { nome: 'Ana', email: 'ana@empresa.com', senha: 'senha123' });
  });
});

describe('verificação em duas etapas', () => {
  beforeEach(() => {
    apiPost.mockReset();
    localStorage.clear();
  });

  async function entrarAteVerificacao() {
    apiPost.mockResolvedValueOnce({ token: null, requer2fa: true, requerConfigurar2fa: false, desafioToken: 'desafio-9' });
    const user = userEvent.setup();
    montar('/login');
    await user.type(screen.getByLabelText(/E-mail/), 'ana@empresa.com');
    await user.type(screen.getByLabelText(/Senha/), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    await screen.findByText('Confirme seu acesso');
    return user;
  }

  it('código errado mostra erro e permanece na verificação', async () => {
    const user = await entrarAteVerificacao();
    apiPost.mockRejectedValue(Object.assign(new Error('Código incorreto.'), { status: 401 }));
    await user.type(screen.getByLabelText(/Código de verificação/), '000000');
    await user.click(screen.getByRole('button', { name: 'Verificar e entrar' }));
    expect(await screen.findByText(/Código incorreto ou expirado/)).toBeInTheDocument();
    expect(screen.queryByText('Área logada')).not.toBeInTheDocument();
  });

  it('código certo conclui o login', async () => {
    const user = await entrarAteVerificacao();
    apiPost.mockResolvedValueOnce({ token: 'jwt-ok', tipo: 'Bearer', usuario: { id: 1, nome: 'Ana', email: 'ana@empresa.com', papel: 'ADMIN' } });
    await user.type(screen.getByLabelText(/Código de verificação/), '123456');
    await user.click(screen.getByRole('button', { name: 'Verificar e entrar' }));
    expect(await screen.findByText('Área logada')).toBeInTheDocument();
    expect(apiPost).toHaveBeenLastCalledWith('/auth/2fa/verificar', { desafioToken: 'desafio-9', codigo: '123456' });
  });

  it('ativar o 2FA com código certo conclui o login', async () => {
    apiPost
      .mockResolvedValueOnce({ token: null, requer2fa: false, requerConfigurar2fa: true, desafioToken: 'desafio-7' })
      .mockResolvedValueOnce({ secret: 'JBSWY3DPEHPK3PXP', otpauthUrl: 'otpauth://totp/Empresa360:ana@empresa.com?secret=JBSWY3DPEHPK3PXP' })
      .mockResolvedValueOnce({ token: 'jwt-ok', tipo: 'Bearer', usuario: { id: 1, nome: 'Ana', email: 'ana@empresa.com', papel: 'ADMIN' } });
    const user = userEvent.setup();
    montar('/login');
    await user.type(screen.getByLabelText(/E-mail/), 'ana@empresa.com');
    await user.type(screen.getByLabelText(/Senha/), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    await screen.findByText('Verificação em duas etapas');
    await user.type(await screen.findByLabelText(/Código de 6 dígitos/), '654321');
    await user.click(screen.getByRole('button', { name: 'Ativar e entrar' }));
    expect(await screen.findByText('Área logada')).toBeInTheDocument();
    expect(apiPost).toHaveBeenLastCalledWith('/auth/2fa/ativar', { desafioToken: 'desafio-7', codigo: '654321' });
  });

  it('sem desafio em memória, as telas de 2FA voltam ao login', async () => {
    montar('/verificar-2fa');
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Confirme seu acesso')).not.toBeInTheDocument());
  });
});
