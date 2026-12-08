import { beforeEach, describe, expect, it, vi } from 'vitest';
import { demoRequest, resetDemoDb } from '../demo/demoApi.js';

// Testes da camada mock do modo de demonstração (GitHub Pages).
// Exercitam as mesmas rotas e regras do CONTRATO-API.md, sem rede.

async function loginCompleto(email, senha, codigo = '123456') {
  const login = await demoRequest('POST', '/auth/login', { email, senha });
  if (login.requerConfigurar2fa) {
    await demoRequest('POST', '/auth/2fa/configurar', { desafioToken: login.desafioToken });
    const sessao = await demoRequest('POST', '/auth/2fa/ativar', { desafioToken: login.desafioToken, codigo });
    return sessao.token;
  }
  const sessao = await demoRequest('POST', '/auth/2fa/verificar', { desafioToken: login.desafioToken, codigo });
  return sessao.token;
}

const admin = () => loginCompleto('admin@empresa360.local', 'admin123');

describe('demo: autenticação', () => {
  beforeEach(() => {
    resetDemoDb();
    localStorage.clear();
  });

  it('primeiro login do admin pede configuração do 2FA e aceita qualquer código de 6 dígitos', async () => {
    const login = await demoRequest('POST', '/auth/login', { email: 'admin@empresa360.local', senha: 'admin123' });
    expect(login.token).toBeNull();
    expect(login.requerConfigurar2fa).toBe(true);
    expect(login.usuario).toMatchObject({ nome: 'Mariana Costa', papel: 'ADMIN' });

    const config = await demoRequest('POST', '/auth/2fa/configurar', { desafioToken: login.desafioToken });
    expect(config.secret).toBe('DEMOSTRACAO234567');
    expect(config.otpauthUrl).toContain('otpauth://totp/');

    const sessao = await demoRequest('POST', '/auth/2fa/ativar', { desafioToken: login.desafioToken, codigo: '123456' });
    expect(sessao.token).toBe('demo-token-u1');
    const eu = await demoRequest('GET', '/auth/eu', undefined, sessao.token);
    expect(eu).toMatchObject({ email: 'admin@empresa360.local', papel: 'ADMIN' });
  });

  it('segundo login pede verificação; código de 6 dígitos qualquer entra, código curto é recusado', async () => {
    await admin();
    const login = await demoRequest('POST', '/auth/login', { email: 'admin@empresa360.local', senha: 'admin123' });
    expect(login.requer2fa).toBe(true);
    await expect(
      demoRequest('POST', '/auth/2fa/verificar', { desafioToken: login.desafioToken, codigo: '12345' }),
    ).rejects.toMatchObject({ status: 401 });
    const sessao = await demoRequest('POST', '/auth/2fa/verificar', { desafioToken: login.desafioToken, codigo: '000000' });
    expect(sessao.usuario.papel).toBe('ADMIN');
  });

  it('senha errada e e-mail inexistente retornam 401', async () => {
    await expect(demoRequest('POST', '/auth/login', { email: 'admin@empresa360.local', senha: 'errada' })).rejects.toMatchObject({ status: 401 });
    await expect(demoRequest('POST', '/auth/login', { email: 'ninguem@exemplo.com', senha: 'admin123' })).rejects.toMatchObject({ status: 401 });
  });

  it('cadastro de conta nova funciona em memória e e-mail duplicado retorna 409', async () => {
    const registro = await demoRequest('POST', '/auth/registro', { nome: 'Ana Recrutadora', email: 'ana@exemplo.com', senha: 'senha123' });
    expect(registro.usuario.papel).toBe('ADMIN');
    expect(registro.requerConfigurar2fa).toBe(true);
    const sessao = await demoRequest('POST', '/auth/2fa/ativar', { desafioToken: registro.desafioToken, codigo: '654321' });
    const eu = await demoRequest('GET', '/auth/eu', undefined, sessao.token);
    expect(eu.nome).toBe('Ana Recrutadora');

    await expect(
      demoRequest('POST', '/auth/registro', { nome: 'Outra Ana', email: 'ana@exemplo.com', senha: 'senha123' }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      demoRequest('POST', '/auth/registro', { nome: 'Bia', email: 'bia@exemplo.com', senha: 'curta' }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('sem sessão, rotas protegidas retornam 401', async () => {
    await expect(demoRequest('GET', '/clientes')).rejects.toMatchObject({ status: 401 });
    await expect(demoRequest('GET', '/dashboard/resumo')).rejects.toMatchObject({ status: 401 });
  });

  it('o cliente HTTP usa o mock no modo demo, sem tocar na rede', async () => {
    // DEMO_MODE é constante de build: importa o cliente de novo já com o env ligado.
    vi.stubEnv('VITE_DEMO_MODE', '1');
    vi.resetModules();
    const { api, clearSession, saveSession } = await import('../api/client.js');
    const fetchMock = vi.fn(async () => {
      throw new Error('rede proibida no modo demo');
    });
    vi.stubGlobal('fetch', fetchMock);
    try {
      const login = await api.post('/auth/login', { email: 'vendedor@empresa360.local', senha: 'venda123' });
      await api.post('/auth/2fa/configurar', { desafioToken: login.desafioToken });
      const sessao = await api.post('/auth/2fa/ativar', { desafioToken: login.desafioToken, codigo: '123456' });
      saveSession(sessao.token, sessao.usuario);
      const eu = await api.get('/auth/eu');
      expect(eu.papel).toBe('VENDEDOR');
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
      clearSession();
    }
  });
});

describe('demo: cadastros e estoque', () => {
  beforeEach(() => resetDemoDb());

  it('clientes: paginação, busca e CRUD em memória', async () => {
    const token = await admin();
    const pagina = await demoRequest('GET', '/clientes?page=0&size=3&sort=nome,asc', undefined, token);
    expect(pagina.totalElements).toBe(8);
    expect(pagina.content).toHaveLength(3);
    expect(pagina.totalPages).toBe(3);

    const busca = await demoRequest('GET', '/clientes?busca=prisma', undefined, token);
    expect(busca.content).toHaveLength(1);
    expect(busca.content[0].nome).toContain('Prisma');

    const criado = await demoRequest('POST', '/clientes', {
      nome: 'Padaria Trigo Real', documento: '12345678000195', tipoPessoa: 'JURIDICA',
      email: 'contato@trigoreal.exemplo', telefone: '11911112222',
      endereco: { logradouro: 'Rua A', numero: '10', complemento: '', bairro: 'Centro', cidade: 'São Paulo', uf: 'SP', cep: '01001000' },
    }, token);
    expect(criado.id).toBe(9);

    const editado = await demoRequest('PUT', `/clientes/${criado.id}`, { ...criado, nome: 'Padaria Trigo Real II' }, token);
    expect(editado.nome).toBe('Padaria Trigo Real II');

    await demoRequest('DELETE', `/clientes/${criado.id}`, undefined, token);
    const depois = await demoRequest('GET', `/clientes/${criado.id}`, undefined, token);
    expect(depois.ativo).toBe(false);
  });

  it('produtos abaixo do mínimo e custo médio ponderado na entrada', async () => {
    const token = await admin();
    const alertas = await demoRequest('GET', '/produtos?abaixoMinimo=true&size=100', undefined, token);
    const nomes = alertas.content.map((p) => p.nome);
    expect(nomes).toContain('Pasta suspensa (pct 10)');
    expect(nomes).toContain('HD externo 1TB USB 3.0');
    expect(alertas.content).toHaveLength(2);

    // Mouse: 120 un. a custo médio 27,40. Entrada de 30 a 30,00 → (120*27,40 + 30*30)/150 = 27,92
    await demoRequest('POST', '/produtos/3/movimentacoes', { tipo: 'ENTRADA', quantidade: 30, custoUnitario: 30, motivo: 'Reposição' }, token);
    const mouse = await demoRequest('GET', '/produtos/3', undefined, token);
    expect(mouse.estoqueAtual).toBe(150);
    expect(mouse.custoMedio).toBeCloseTo(27.92, 2);

    await expect(
      demoRequest('POST', '/produtos/3/movimentacoes', { tipo: 'SAIDA', quantidade: 9999 }, token),
    ).rejects.toMatchObject({ status: 409 });

    await demoRequest('POST', '/produtos/3/movimentacoes', { tipo: 'AJUSTE', quantidade: 140, motivo: 'Contagem' }, token);
    const ajustado = await demoRequest('GET', '/produtos/3', undefined, token);
    expect(ajustado.estoqueAtual).toBe(140);
  });

  it('SKU duplicado retorna 409', async () => {
    const token = await admin();
    await expect(
      demoRequest('POST', '/produtos', { sku: 'PAP-001', nome: 'Cópia', precoVenda: 10, estoqueMinimo: 0, unidade: 'UN' }, token),
    ).rejects.toMatchObject({ status: 409 });
  });
});

describe('demo: pedidos, compras e financeiro', () => {
  beforeEach(() => resetDemoDb());

  it('ciclo do pedido: criar → confirmar baixa estoque → faturar gera parcelas → entregar', async () => {
    const token = await admin();
    const antes = await demoRequest('GET', '/produtos/3', undefined, token);

    const pedido = await demoRequest('POST', '/pedidos', {
      clienteId: 1, itens: [{ produtoId: 3, quantidade: 2 }], descontoPercentual: 0, observacao: '',
    }, token);
    expect(pedido.status).toBe('RASCUNHO');
    expect(pedido.total).toBeCloseTo(99.8, 2);

    const confirmado = await demoRequest('POST', `/pedidos/${pedido.id}/confirmar`, undefined, token);
    expect(confirmado.status).toBe('CONFIRMADO');
    const depois = await demoRequest('GET', '/produtos/3', undefined, token);
    expect(depois.estoqueAtual).toBe(antes.estoqueAtual - 2);

    const primeiroVencimento = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
    const faturado = await demoRequest('POST', `/pedidos/${pedido.id}/faturar`, { parcelas: 2, primeiroVencimento }, token);
    expect(faturado.status).toBe('FATURADO');

    const receber = await demoRequest('GET', '/financeiro/receber?size=100&sort=vencimento,asc', undefined, token);
    const parcelas = receber.content.filter((c) => c.origemTipo === 'PEDIDO' && c.origemId === pedido.id);
    expect(parcelas).toHaveLength(2);
    expect(parcelas[0].valor + parcelas[1].valor).toBeCloseTo(pedido.total, 2);

    const entregue = await demoRequest('POST', `/pedidos/${pedido.id}/entregar`, undefined, token);
    expect(entregue.status).toBe('ENTREGUE');
    await expect(demoRequest('POST', `/pedidos/${pedido.id}/confirmar`, undefined, token)).rejects.toMatchObject({ status: 409 });
  });

  it('cancelar confirmado estorna o estoque; faturado com parcela paga retorna 409', async () => {
    const token = await admin();
    const pedido = await demoRequest('POST', '/pedidos', { clienteId: 2, itens: [{ produtoId: 4, quantidade: 3 }], descontoPercentual: 0 }, token);
    await demoRequest('POST', `/pedidos/${pedido.id}/confirmar`, undefined, token);
    const tecladoBaixado = await demoRequest('GET', '/produtos/4', undefined, token);
    await demoRequest('POST', `/pedidos/${pedido.id}/cancelar`, undefined, token);
    const tecladoEstornado = await demoRequest('GET', '/produtos/4', undefined, token);
    expect(tecladoEstornado.estoqueAtual).toBe(tecladoBaixado.estoqueAtual + 3);

    // Pedido 1001 (ENTREGUE) tem parcelas pagas; um faturado novo com baixa também bloqueia.
    const pedido2 = await demoRequest('POST', '/pedidos', { clienteId: 2, itens: [{ produtoId: 4, quantidade: 1 }], descontoPercentual: 0 }, token);
    await demoRequest('POST', `/pedidos/${pedido2.id}/confirmar`, undefined, token);
    await demoRequest('POST', `/pedidos/${pedido2.id}/faturar`, { parcelas: 1, primeiroVencimento: '2099-01-10' }, token);
    const receber = await demoRequest('GET', '/financeiro/receber?size=100', undefined, token);
    const conta = receber.content.find((c) => c.origemId === pedido2.id);
    await demoRequest('POST', `/financeiro/receber/${conta.id}/baixar`, { pagoEm: '2099-01-10', formaPagamento: 'PIX' }, token);
    await expect(demoRequest('POST', `/pedidos/${pedido2.id}/cancelar`, undefined, token)).rejects.toMatchObject({ status: 409 });
  });

  it('teto de desconto por papel: vendedor até 10%', async () => {
    const token = await loginCompleto('vendedor@empresa360.local', 'venda123');
    await expect(
      demoRequest('POST', '/pedidos', { clienteId: 1, itens: [{ produtoId: 1, quantidade: 1 }], descontoPercentual: 20 }, token),
    ).rejects.toMatchObject({ status: 422 });
    const ok = await demoRequest('POST', '/pedidos', { clienteId: 1, itens: [{ produtoId: 1, quantidade: 1 }], descontoPercentual: 10 }, token);
    expect(ok.descontoPercentual).toBe(10);
  });

  it('permissões por papel retornam 403', async () => {
    const vendedor = await loginCompleto('vendedor@empresa360.local', 'venda123');
    await expect(demoRequest('POST', '/produtos', { sku: 'X-1', nome: 'X', precoVenda: 1 }, vendedor)).rejects.toMatchObject({ status: 403 });
    await expect(demoRequest('GET', '/financeiro/receber', undefined, vendedor)).rejects.toMatchObject({ status: 403 });
    const estoque = await loginCompleto('estoque@empresa360.local', 'estoque123');
    await expect(demoRequest('POST', '/pedidos', { clienteId: 1, itens: [{ produtoId: 1, quantidade: 1 }] }, estoque)).rejects.toMatchObject({ status: 403 });
  });

  it('ciclo da compra: criar → enviar → receber entra estoque e gera contas a pagar', async () => {
    const token = await admin();
    const compra = await demoRequest('POST', '/compras', {
      fornecedorId: 3, itens: [{ produtoId: 10, quantidade: 30, custoUnitario: 14.8 }],
    }, token);
    expect(compra.status).toBe('RASCUNHO');
    await demoRequest('POST', `/compras/${compra.id}/enviar`, undefined, token);
    const pastaAntes = await demoRequest('GET', '/produtos/10', undefined, token);
    await demoRequest('POST', `/compras/${compra.id}/receber`, { parcelas: 2, primeiroVencimento: '2099-02-01' }, token);
    const pastaDepois = await demoRequest('GET', '/produtos/10', undefined, token);
    expect(pastaDepois.estoqueAtual).toBe(pastaAntes.estoqueAtual + 30);
    const pagar = await demoRequest('GET', '/financeiro/pagar?size=100', undefined, token);
    expect(pagar.content.filter((c) => c.origemTipo === 'COMPRA' && c.origemId === compra.id)).toHaveLength(2);
    await expect(demoRequest('POST', `/compras/${compra.id}/receber`, { parcelas: 1 }, token)).rejects.toMatchObject({ status: 409 });
  });

  it('financeiro: vencidas derivadas, baixa, lançamento manual e inadimplência', async () => {
    const token = await admin();
    const vencidas = await demoRequest('GET', '/financeiro/receber?status=VENCIDA&size=100', undefined, token);
    expect(vencidas.content.length).toBeGreaterThanOrEqual(2);
    expect(vencidas.content.every((c) => c.status === 'VENCIDA')).toBe(true);

    const alvo = vencidas.content[0];
    const baixada = await demoRequest('POST', `/financeiro/receber/${alvo.id}/baixar`, { pagoEm: new Date().toISOString().slice(0, 10), formaPagamento: 'PIX' }, token);
    expect(baixada.status).toBe('PAGA');
    await expect(demoRequest('POST', `/financeiro/receber/${alvo.id}/baixar`, { pagoEm: '2099-01-01', formaPagamento: 'PIX' }, token)).rejects.toMatchObject({ status: 409 });

    const manual = await demoRequest('POST', '/financeiro/pagar', { descricao: 'Manutenção do ar-condicionado', valor: 350, vencimento: '2099-03-01' }, token);
    expect(manual.status).toBe('ABERTA');
    expect(manual.origemTipo).toBe('MANUAL');

    const inad = await demoRequest('GET', '/financeiro/inadimplencia', undefined, token);
    expect(inad.total).toBeGreaterThan(0);
    expect(inad.contas[0].diasAtraso).toBeGreaterThanOrEqual(1);

    const fluxo = await demoRequest('GET', '/financeiro/fluxo-caixa?de=2000-01-01&ate=2099-12-31', undefined, token);
    expect(fluxo.realizado.some((m) => m.entradas > 0)).toBe(true);
    expect(fluxo.previsto.some((m) => m.saidas > 0)).toBe(true);
  });
});

describe('demo: dashboard, relatórios, usuários e auditoria', () => {
  beforeEach(() => resetDemoDb());

  it('resumo do dashboard reflete o seed', async () => {
    const token = await admin();
    const resumo = await demoRequest('GET', '/dashboard/resumo', undefined, token);
    expect(resumo.totalClientes).toBe(8);
    expect(resumo.totalProdutos).toBe(12);
    expect(resumo.produtosAbaixoMinimo).toBe(2);
    expect(resumo.contasReceberAbertas).toBeGreaterThan(0);
    expect(resumo.contasPagarAbertas).toBeGreaterThan(0);
  });

  it('vendas por período, rankings e contas vencendo', async () => {
    const token = await admin();
    const ate = new Date();
    const de = new Date(ate.getTime() - 29 * 86400000);
    const iso = (d) => d.toISOString().slice(0, 10);
    const vendas = await demoRequest('GET', `/relatorios/vendas-por-periodo?de=${iso(de)}&ate=${iso(ate)}&agrupar=DIA`, undefined, token);
    expect(vendas.length).toBeGreaterThanOrEqual(5);
    expect(vendas.reduce((a, v) => a + v.totalVendas, 0)).toBeGreaterThan(0);

    const topProdutos = await demoRequest('GET', '/relatorios/top-produtos?limite=5', undefined, token);
    expect(topProdutos).toHaveLength(5);
    expect(topProdutos[0].receita).toBeGreaterThanOrEqual(topProdutos[1].receita);

    const topClientes = await demoRequest('GET', '/relatorios/top-clientes?limite=10', undefined, token);
    expect(topClientes.map((c) => c.nome)).toContain('Construtora Alicerce');

    const vencendo = await demoRequest('GET', '/relatorios/contas-vencendo?dias=7', undefined, token);
    expect(vencendo.some((c) => c.tipo === 'RECEBER')).toBe(true);
    expect(vencendo.every((c) => c.status === 'ABERTA')).toBe(true);
  });

  it('usuários: criar, desativar bloqueia o login', async () => {
    const token = await admin();
    const lista = await demoRequest('GET', '/usuarios?size=100', undefined, token);
    expect(lista.totalElements).toBe(4);

    const novo = await demoRequest('POST', '/usuarios', { nome: 'Lia Prado', email: 'lia@empresa360.local', senha: 'lia12345', papel: 'VENDEDOR' }, token);
    const tokenLia = await loginCompleto('lia@empresa360.local', 'lia12345');
    expect(tokenLia).toBeTruthy();

    await demoRequest('PATCH', `/usuarios/${novo.id}/ativo`, { ativo: false }, token);
    await expect(demoRequest('POST', '/auth/login', { email: 'lia@empresa360.local', senha: 'lia12345' })).rejects.toMatchObject({ status: 401 });
  });

  it('auditoria registra as ações feitas na sessão', async () => {
    const token = await admin();
    await demoRequest('POST', '/clientes', {
      nome: 'Cliente Auditoria', documento: '52998224725', tipoPessoa: 'FISICA', email: '', telefone: '',
      endereco: { logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '', cep: '' },
    }, token);
    const auditoria = await demoRequest('GET', '/auditoria?entidade=CLIENTE&size=50', undefined, token);
    expect(auditoria.content.some((a) => a.acao === 'CRIADO' && a.detalhe.includes('Cliente Auditoria'))).toBe(true);
  });
});
