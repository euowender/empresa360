import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Testes de interface do modo de demonstração (GitHub Pages):
// login com as contas demo, 2FA simulado com aviso honesto, banner,
// navegação pelas telas principais e CRUD em memória — tudo sem rede.
// DEMO_MODE é constante de build, então os módulos são importados já com
// VITE_DEMO_MODE=1 (stub + resetModules antes dos imports dinâmicos).

vi.mock('qrcode', () => ({
  default: { toDataURL: vi.fn(async () => 'data:image/png;base64,QRDEMO') },
}));

let render;
let screen;
let cleanup;
let userEvent;
let MemoryRouter;
let App;
let demoRequest;
let resetDemoDb;
let fetchMock;

beforeAll(async () => {
  vi.stubEnv('VITE_DEMO_MODE', '1');
  vi.resetModules();
  ({ render, screen, cleanup } = await import('@testing-library/react'));
  userEvent = (await import('@testing-library/user-event')).default;
  ({ MemoryRouter } = await import('react-router-dom'));
  App = (await import('../App.jsx')).default;
  ({ demoRequest, resetDemoDb } = await import('../demo/demoApi.js'));
});

afterAll(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function montarApp(rotaInicial = '/') {
  return render(
    <MemoryRouter initialEntries={[rotaInicial]}>
      <App />
    </MemoryRouter>,
  );
}

async function entrarComoAdmin(user) {
  await user.click(await screen.findByRole('button', { name: /Administrador/ }));
  await user.click(screen.getByRole('button', { name: 'Entrar' }));
  await screen.findByText('Verificação em duas etapas');
  await user.type(await screen.findByLabelText(/Código de 6 dígitos/), '123456');
  await user.click(screen.getByRole('button', { name: 'Ativar e entrar' }));
  await screen.findByText('Vendas (30 dias)');
}

describe('modo de demonstração (interface)', () => {
  // O import dinâmico não registra a limpeza automática do RTL.
  afterEach(() => cleanup());

  beforeEach(() => {
    resetDemoDb();
    localStorage.clear();
    fetchMock = vi.fn(async () => {
      throw new Error('rede proibida no modo demo');
    });
    vi.stubGlobal('fetch', fetchMock);
  });

  it('login demo: contas clicáveis, banner, 2FA honesto e navegação pelas telas principais', async () => {
    const user = userEvent.setup();
    montarApp('/');

    // Tela de login da demonstração
    expect(await screen.findByText(/Versão de demonstração — dados fictícios/)).toBeInTheDocument();
    expect(screen.getByText('Contas de demonstração')).toBeInTheDocument();
    expect(screen.getByText(/admin@empresa360\.local/)).toBeInTheDocument();

    // Toque na conta de administrador preenche e entra
    await user.click(screen.getByRole('button', { name: /Administrador/ }));
    expect(screen.getByLabelText(/E-mail/)).toHaveValue('admin@empresa360.local');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    // Configuração do 2FA com aviso honesto e QR de demonstração
    expect(await screen.findByText('Verificação em duas etapas')).toBeInTheDocument();
    expect(await screen.findByText(/Demonstração — código aceito para fins de teste/)).toBeInTheDocument();
    expect(await screen.findByAltText(/QR code/)).toBeInTheDocument();
    expect(screen.getByText('DEMO STRA CAO2 3456 7')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Código de 6 dígitos/), '123456');
    await user.click(screen.getByRole('button', { name: 'Ativar e entrar' }));

    // Dashboard com banner e dados do seed
    expect(await screen.findByText('Vendas (30 dias)')).toBeInTheDocument();
    expect(screen.getByText(/Versão de demonstração — dados fictícios/)).toBeInTheDocument();
    expect(screen.getByText('Produtos abaixo do mínimo')).toBeInTheDocument();
    expect(screen.getAllByText('Clientes').length).toBeGreaterThanOrEqual(2); // menu + cartão do dashboard
    expect(screen.queryByText(/Ops!/)).not.toBeInTheDocument();

    // Produtos / Estoque
    await user.click(screen.getByRole('link', { name: /Produtos/ }));
    expect(await screen.findByText('Papel sulfite A4 75g (resma)')).toBeInTheDocument();
    expect(screen.getByText('Pasta suspensa (pct 10)')).toBeInTheDocument();

    // Pedidos de venda
    await user.click(screen.getByRole('link', { name: /Pedidos/ }));
    expect(await screen.findByText('Pedidos de venda')).toBeInTheDocument();
    expect(await screen.findByText('Construtora Alicerce')).toBeInTheDocument();

    // Financeiro
    await user.click(screen.getByRole('link', { name: /Financeiro/ }));
    expect(await screen.findByRole('tab', { name: 'Contas a receber' })).toBeInTheDocument();
    expect((await screen.findAllByText('Pedido 1001')).length).toBeGreaterThanOrEqual(1);
    await user.click(screen.getByRole('tab', { name: 'Inadimplência' }));
    expect(await screen.findByText(/Total inadimplente/)).toBeInTheDocument();

    // Relatórios
    await user.click(screen.getByRole('link', { name: /Relatórios/ }));
    expect(await screen.findByText('Produtos mais vendidos')).toBeInTheDocument();
    expect(await screen.findByText('Clientes que mais compram')).toBeInTheDocument();

    // Clientes
    await user.click(screen.getByRole('link', { name: /Clientes/ }));
    expect(await screen.findByText('Escritório Contábil Prisma')).toBeInTheDocument();

    expect(screen.queryByText(/Ops!/)).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  }, 30000);

  it('cadastro de conta nova entra no dashboard da demonstração', async () => {
    const user = userEvent.setup();
    montarApp('/cadastro');

    await user.type(screen.getByLabelText(/Nome/), 'Ana Recrutadora');
    await user.type(screen.getByLabelText(/E-mail/), 'ana@exemplo.com');
    await user.type(screen.getByLabelText(/^Senha/), 'senha123');
    await user.type(screen.getByLabelText(/Confirmar senha/), 'senha123');
    await user.click(screen.getByRole('button', { name: 'Criar conta' }));

    expect(await screen.findByText(/Demonstração — código aceito para fins de teste/)).toBeInTheDocument();
    await user.type(await screen.findByLabelText(/Código de 6 dígitos/), '654321');
    await user.click(screen.getByRole('button', { name: 'Ativar e entrar' }));

    expect(await screen.findByText('Vendas (30 dias)')).toBeInTheDocument();
    expect(screen.getByText('Ana Recrutadora')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  }, 30000);

  it('segundo login pede a verificação e qualquer código de 6 dígitos entra', async () => {
    // Ativa o 2FA do admin direto na camada mock (simula o primeiro acesso já feito).
    const login = await demoRequest('POST', '/auth/login', { email: 'admin@empresa360.local', senha: 'admin123' });
    await demoRequest('POST', '/auth/2fa/configurar', { desafioToken: login.desafioToken });
    await demoRequest('POST', '/auth/2fa/ativar', { desafioToken: login.desafioToken, codigo: '123456' });

    const user = userEvent.setup();
    montarApp('/login');
    await user.click(await screen.findByRole('button', { name: /Administrador/ }));
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('Confirme seu acesso')).toBeInTheDocument();
    expect(screen.getByText(/Demonstração — código aceito para fins de teste/)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Código de verificação/), '999999');
    await user.click(screen.getByRole('button', { name: 'Verificar e entrar' }));
    expect(await screen.findByText('Vendas (30 dias)')).toBeInTheDocument();
  }, 30000);

  it('criar produto pela interface funciona em memória', async () => {
    const user = userEvent.setup();
    montarApp('/');
    await entrarComoAdmin(user);

    await user.click(screen.getByRole('link', { name: /Produtos/ }));
    await user.click(await screen.findByRole('button', { name: '+ Novo produto' }));
    await user.type(screen.getByLabelText(/SKU/), 'DEMO-001');
    // Nome começando com "A" para cair na primeira página (lista ordenada por nome).
    await user.type(screen.getByLabelText(/^Nome/), 'Acessório criado na demonstração');
    await user.type(screen.getByLabelText(/Preço de venda/), '2590');
    await user.click(screen.getByRole('button', { name: 'Salvar produto' }));

    expect(await screen.findByText('Acessório criado na demonstração')).toBeInTheDocument();
    expect(screen.getAllByText(/Produto salvo com sucesso/).length).toBeGreaterThanOrEqual(1);
    expect(fetchMock).not.toHaveBeenCalled();
  }, 30000);
});
