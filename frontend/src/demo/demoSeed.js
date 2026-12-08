// Seed fictício do modo de demonstração.
// Todos os dados são inventados e as datas são relativas a "hoje" para que
// dashboard, relatórios e vencimentos sempre tenham conteúdo coerente.
// Documentos (CPF/CNPJ) são gerados com dígitos verificadores válidos para
// que a edição dos registros de exemplo passe nas validações do formulário.

const pad = (n) => String(n).padStart(2, '0');

export function isoDate(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(base, dias) {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  d.setDate(d.getDate() + dias);
  return d;
}

/** Soma meses a uma data ISO (yyyy-MM-dd), ajustando o dia ao fim do mês. */
export function addMonthsIso(iso, meses) {
  const [ano, mes, dia] = String(iso).split('-').map(Number);
  const d = new Date(ano, mes - 1 + meses, 1);
  const ultimoDia = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(dia, ultimoDia));
  return isoDate(d);
}

export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

/** Gera um CPF válido a partir dos 9 primeiros dígitos (só para o seed). */
function cpf(base9) {
  const d = String(base9).replace(/\D/g, '').padStart(9, '0').slice(0, 9);
  const calc = (slice) => {
    let sum = 0;
    for (let i = 0; i < slice.length; i += 1) sum += Number(slice[i]) * (slice.length + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  const d1 = calc(d);
  const d2 = calc(d + d1);
  return `${d}${d1}${d2}`;
}

/** Gera um CNPJ válido a partir dos 12 primeiros dígitos (só para o seed). */
function cnpj(base12) {
  const d = String(base12).replace(/\D/g, '').padStart(12, '0').slice(0, 12);
  const calc = (slice, weights) => {
    let sum = 0;
    for (let i = 0; i < slice.length; i += 1) sum += Number(slice[i]) * weights[i];
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  const d1 = calc(d, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calc(d + d1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return `${d}${d1}${d2}`;
}

function endereco(logradouro, numero, bairro, cidade, uf, cep) {
  return { logradouro, numero, complemento: '', bairro, cidade, uf, cep };
}

/** Divide um total em parcelas mensais (última absorve o arredondamento). */
export function dividirParcelas(total, parcelas, primeiroVencimento) {
  const n = Math.max(1, Math.floor(Number(parcelas) || 1));
  const base = round2(total / n);
  return Array.from({ length: n }, (_, i) => ({
    valor: i === n - 1 ? round2(total - base * (n - 1)) : base,
    vencimento: addMonthsIso(primeiroVencimento, i),
    parcelaNumero: i + 1,
    totalParcelas: n,
  }));
}

export function buildSeed(hoje = new Date()) {
  const dia = (offset) => isoDate(addDays(hoje, offset));
  const ts = (offset, hora = 10, minuto = 0) => {
    const d = addDays(hoje, offset);
    d.setHours(hora, minuto, 0, 0);
    return d.toISOString();
  };

  const usuarios = [
    { id: 1, nome: 'Mariana Costa', email: 'admin@empresa360.local', senha: 'admin123', papel: 'ADMIN', ativo: true, doisFatoresAtivo: false, secret2fa: null },
    { id: 2, nome: 'Rafael Souza', email: 'financeiro@empresa360.local', senha: 'financ123', papel: 'FINANCEIRO', ativo: true, doisFatoresAtivo: false, secret2fa: null },
    { id: 3, nome: 'Juliana Almeida', email: 'vendedor@empresa360.local', senha: 'venda123', papel: 'VENDEDOR', ativo: true, doisFatoresAtivo: false, secret2fa: null },
    { id: 4, nome: 'Pedro Santos', email: 'estoque@empresa360.local', senha: 'estoque123', papel: 'ESTOQUE', ativo: true, doisFatoresAtivo: false, secret2fa: null },
  ];

  const clientes = [
    { id: 1, nome: 'Escritório Contábil Prisma', documento: cnpj('112223330001'), tipoPessoa: 'JURIDICA', email: 'contato@prismacontabil.exemplo', telefone: '11987654321', endereco: endereco('Av. Paulista', '1048', 'Bela Vista', 'São Paulo', 'SP', '01310100'), ativo: true, criadoEm: ts(-120) },
    { id: 2, nome: 'Mariana Duarte', documento: cpf('529982247'), tipoPessoa: 'FISICA', email: 'mariana.duarte@exemplo.com', telefone: '21976543210', endereco: endereco('Rua das Flores', '230', 'Centro', 'Rio de Janeiro', 'RJ', '20040020'), ativo: true, criadoEm: ts(-105) },
    { id: 3, nome: 'Clínica Vida Plena', documento: cnpj('223334440001'), tipoPessoa: 'JURIDICA', email: 'administrativo@vidaplena.exemplo', telefone: '3133221100', endereco: endereco('Av. Afonso Pena', '1500', 'Funcionários', 'Belo Horizonte', 'MG', '30130005'), ativo: true, criadoEm: ts(-98) },
    { id: 4, nome: 'Roberto Ferreira', documento: cpf('111444777'), tipoPessoa: 'FISICA', email: 'roberto.ferreira@exemplo.com', telefone: '41999887766', endereco: endereco('Rua XV de Novembro', '812', 'Centro', 'Curitiba', 'PR', '80020010'), ativo: true, criadoEm: ts(-90) },
    { id: 5, nome: 'Construtora Alicerce', documento: cnpj('334445550001'), tipoPessoa: 'JURIDICA', email: 'compras@alicerce.exemplo', telefone: '7133112233', endereco: endereco('Av. Tancredo Neves', '620', 'Pituba', 'Salvador', 'BA', '41820021'), ativo: true, criadoEm: ts(-84) },
    { id: 6, nome: 'Camila Nogueira', documento: cpf('987654321'), tipoPessoa: 'FISICA', email: 'camila.nogueira@exemplo.com', telefone: '85988776655', endereco: endereco('Rua Beira Mar', '45', 'Meireles', 'Fortaleza', 'CE', '60165080'), ativo: true, criadoEm: ts(-76) },
    { id: 7, nome: 'Papelaria Central', documento: cnpj('445556660001'), tipoPessoa: 'JURIDICA', email: 'pedidos@papelariacentral.exemplo', telefone: '6232445566', endereco: endereco('Av. Goiás', '900', 'Setor Central', 'Goiânia', 'GO', '74015010'), ativo: true, criadoEm: ts(-70) },
    { id: 8, nome: 'Diego Martins', documento: cpf('123456789'), tipoPessoa: 'FISICA', email: 'diego.martins@exemplo.com', telefone: '51977665544', endereco: endereco('Rua dos Andradas', '1200', 'Centro Histórico', 'Porto Alegre', 'RS', '90020007'), ativo: true, criadoEm: ts(-64) },
  ];

  const fornecedores = [
    { id: 1, nome: 'Distribuidora TechSul', documento: cnpj('556667770001'), tipoPessoa: 'JURIDICA', email: 'vendas@techsul.exemplo', telefone: '1140045000', endereco: endereco('Rod. Anhanguera, km 28', 's/n', 'Distrito Industrial', 'Osasco', 'SP', '06276000'), ativo: true, criadoEm: ts(-118) },
    { id: 2, nome: 'Móveis OfficeMax Brasil', documento: cnpj('667778880001'), tipoPessoa: 'JURIDICA', email: 'atacado@officemax.exemplo', telefone: '1938002200', endereco: endereco('Av. das Indústrias', '3500', 'Jardim do Lago', 'Campinas', 'SP', '13050000'), ativo: true, criadoEm: ts(-110) },
    { id: 3, nome: 'Suprimentos Vale', documento: cnpj('778889990001'), tipoPessoa: 'JURIDICA', email: 'contato@suprimentosvale.exemplo', telefone: '1239008800', endereco: endereco('Rua do Comércio', '77', 'Centro', 'São José dos Campos', 'SP', '12210000'), ativo: true, criadoEm: ts(-100) },
    { id: 4, nome: 'InfoParts Atacado', documento: cnpj('889990000001'), tipoPessoa: 'JURIDICA', email: 'pedidos@infoparts.exemplo', telefone: '4133779900', endereco: endereco('Av. das Torres', '2100', 'São José dos Pinhais', 'Curitiba', 'PR', '83005000'), ativo: true, criadoEm: ts(-92) },
  ];

  const produtos = [
    { id: 1, sku: 'PAP-001', nome: 'Papel sulfite A4 75g (resma)', descricao: 'Resma com 500 folhas', precoVenda: 32.9, custoMedio: 21.5, estoqueAtual: 240, estoqueMinimo: 50, unidade: 'UN', ativo: true },
    { id: 2, sku: 'INF-014', nome: 'Toner compatível TN-2370', descricao: 'Cartucho de toner preto', precoVenda: 189.9, custoMedio: 118.0, estoqueAtual: 38, estoqueMinimo: 10, unidade: 'UN', ativo: true },
    { id: 3, sku: 'INF-022', nome: 'Mouse óptico USB', descricao: 'Mouse com fio, 1600 DPI', precoVenda: 49.9, custoMedio: 27.4, estoqueAtual: 120, estoqueMinimo: 20, unidade: 'UN', ativo: true },
    { id: 4, sku: 'INF-023', nome: 'Teclado ABNT2 USB', descricao: 'Teclado padrão brasileiro', precoVenda: 79.9, custoMedio: 44.9, estoqueAtual: 86, estoqueMinimo: 15, unidade: 'UN', ativo: true },
    { id: 5, sku: 'MOV-007', nome: 'Cadeira giratória ergonômica', descricao: 'Encosto em tela, braços reguláveis', precoVenda: 899.0, custoMedio: 540.0, estoqueAtual: 14, estoqueMinimo: 5, unidade: 'UN', ativo: true },
    { id: 6, sku: 'MOV-003', nome: 'Mesa de escritório 120cm', descricao: 'Tampo em MDP, estrutura metálica', precoVenda: 649.0, custoMedio: 389.0, estoqueAtual: 9, estoqueMinimo: 4, unidade: 'UN', ativo: true },
    { id: 7, sku: 'INF-031', nome: 'Monitor 24" Full HD', descricao: 'Painel IPS, HDMI e DisplayPort', precoVenda: 1099.0, custoMedio: 720.0, estoqueAtual: 22, estoqueMinimo: 6, unidade: 'UN', ativo: true },
    { id: 8, sku: 'INF-040', nome: 'Notebook 14" i5 16GB', descricao: 'SSD 512GB, Windows 11', precoVenda: 3899.0, custoMedio: 2750.0, estoqueAtual: 7, estoqueMinimo: 3, unidade: 'UN', ativo: true },
    { id: 9, sku: 'PAP-009', nome: 'Caneta esferográfica azul (cx 50)', descricao: 'Caixa com 50 unidades', precoVenda: 42.5, custoMedio: 24.0, estoqueAtual: 310, estoqueMinimo: 80, unidade: 'CX', ativo: true },
    { id: 10, sku: 'PAP-015', nome: 'Pasta suspensa (pct 10)', descricao: 'Pasta suspensa kraft', precoVenda: 28.9, custoMedio: 15.2, estoqueAtual: 4, estoqueMinimo: 20, unidade: 'PCT', ativo: true },
    { id: 11, sku: 'INF-018', nome: 'Impressora multifuncional Wi-Fi', descricao: 'Tanque de tinta, duplex', precoVenda: 1299.0, custoMedio: 860.0, estoqueAtual: 11, estoqueMinimo: 4, unidade: 'UN', ativo: true },
    { id: 12, sku: 'INF-027', nome: 'HD externo 1TB USB 3.0', descricao: 'Portátil, cabo USB 3.0', precoVenda: 379.9, custoMedio: 245.0, estoqueAtual: 5, estoqueMinimo: 5, unidade: 'UN', ativo: true },
  ];
  const produtoPorId = new Map(produtos.map((p) => [p.id, p]));

  // Pedidos: itens como [produtoId, quantidade]. Parcelas: lista de
  // { vencimentoOffset, pagoOffset|null } para pedidos faturados/entregues.
  const defsPedidos = [
    { dias: -88, clienteId: 1, itens: [[1, 20], [9, 4]], desconto: 0, status: 'ENTREGUE', parcelas: [{ venc: -80, pago: -79 }, { venc: -50, pago: -49 }] },
    { dias: -74, clienteId: 5, itens: [[6, 2], [5, 2]], desconto: 5, status: 'ENTREGUE', parcelas: [{ venc: -66, pago: -65 }, { venc: -36, pago: -35 }, { venc: -6, pago: -5 }] },
    { dias: -61, clienteId: 3, itens: [[7, 3]], desconto: 0, status: 'ENTREGUE', parcelas: [{ venc: -53, pago: -52 }, { venc: -23, pago: -22 }] },
    { dias: -47, clienteId: 7, itens: [[1, 30], [10, 10], [9, 6]], desconto: 0, status: 'FATURADO', parcelas: [{ venc: -39, pago: -38 }, { venc: -12, pago: null }, { venc: 18, pago: null }] },
    { dias: -40, clienteId: 4, itens: [[3, 5]], desconto: 0, status: 'CANCELADO', parcelas: [] },
    { dias: -35, clienteId: 2, itens: [[3, 2], [4, 1]], desconto: 0, status: 'ENTREGUE', parcelas: [{ venc: -27, pago: -26 }] },
    { dias: -28, clienteId: 1, itens: [[2, 4], [1, 10]], desconto: 0, status: 'FATURADO', parcelas: [{ venc: -20, pago: -19 }, { venc: 2, pago: null }] },
    { dias: -21, clienteId: 4, itens: [[8, 1]], desconto: 0, status: 'CONFIRMADO', parcelas: [] },
    { dias: -16, clienteId: 6, itens: [[11, 1], [1, 5]], desconto: 0, status: 'FATURADO', parcelas: [{ venc: 9, pago: null }, { venc: 39, pago: null }] },
    { dias: -12, clienteId: 3, itens: [[5, 4]], desconto: 0, status: 'CONFIRMADO', parcelas: [] },
    { dias: -9, clienteId: 8, itens: [[12, 2], [3, 1]], desconto: 0, status: 'FATURADO', parcelas: [{ venc: -4, pago: null }] },
    { dias: -6, clienteId: 2, itens: [[4, 3]], desconto: 0, status: 'RASCUNHO', parcelas: [] },
    { dias: -3, clienteId: 5, itens: [[7, 2], [6, 1]], desconto: 0, status: 'CONFIRMADO', parcelas: [] },
    { dias: -1, clienteId: 7, itens: [[9, 10]], desconto: 0, status: 'RASCUNHO', parcelas: [] },
  ];

  const pedidos = [];
  const contasReceber = [];
  let contaReceberSeq = 1;

  defsPedidos.forEach((def, idx) => {
    const id = idx + 1;
    const numero = 1001 + idx;
    const itens = def.itens.map(([produtoId, quantidade]) => {
      const p = produtoPorId.get(produtoId);
      return {
        produtoId,
        produtoNome: p.nome,
        quantidade,
        precoUnitario: p.precoVenda,
        subtotal: round2(quantidade * p.precoVenda),
      };
    });
    const subtotal = round2(itens.reduce((a, i) => a + i.subtotal, 0));
    const descontoValor = round2((subtotal * def.desconto) / 100);
    const total = round2(subtotal - descontoValor);

    const historico = [{ statusAnterior: null, statusNovo: 'RASCUNHO', em: ts(def.dias, 9), por: 'Juliana Almeida' }];
    const fluxo = ['RASCUNHO', 'CONFIRMADO', 'FATURADO', 'ENTREGUE'];
    if (def.status === 'CANCELADO') {
      historico.push({ statusAnterior: 'RASCUNHO', statusNovo: 'CANCELADO', em: ts(def.dias + 1, 15), por: 'Juliana Almeida' });
    } else {
      const alvo = fluxo.indexOf(def.status);
      for (let s = 1; s <= alvo; s += 1) {
        historico.push({ statusAnterior: fluxo[s - 1], statusNovo: fluxo[s], em: ts(def.dias + s, 11), por: 'Juliana Almeida' });
      }
    }

    pedidos.push({
      id,
      numero,
      clienteId: def.clienteId,
      status: def.status,
      itens,
      subtotal,
      descontoPercentual: def.desconto,
      descontoValor,
      total,
      observacao: '',
      criadoEm: ts(def.dias, 9),
      historico,
    });

    if (def.parcelas.length) {
      const valores = dividirParcelas(total, def.parcelas.length, dia(def.parcelas[0].venc));
      def.parcelas.forEach((parc, i) => {
        contasReceber.push({
          id: contaReceberSeq++,
          descricao: `Pedido ${numero}`,
          valor: valores[i].valor,
          vencimento: dia(parc.venc),
          status: parc.pago !== null ? 'PAGA' : 'ABERTA',
          pagoEm: parc.pago !== null ? dia(parc.pago) : null,
          formaPagamento: parc.pago !== null ? (i % 2 === 0 ? 'PIX' : 'BOLETO') : null,
          origemTipo: 'PEDIDO',
          origemId: id,
          parcelaNumero: i + 1,
          totalParcelas: def.parcelas.length,
        });
      });
    }
  });

  contasReceber.push(
    { id: contaReceberSeq++, descricao: 'Serviço de instalação de rede', valor: 650.0, vencimento: dia(-16), status: 'PAGA', pagoEm: dia(-15), formaPagamento: 'PIX', origemTipo: 'MANUAL', origemId: null, parcelaNumero: 1, totalParcelas: 1 },
    { id: contaReceberSeq++, descricao: 'Consultoria de infraestrutura', valor: 1200.0, vencimento: dia(4), status: 'ABERTA', pagoEm: null, formaPagamento: null, origemTipo: 'MANUAL', origemId: null, parcelaNumero: 1, totalParcelas: 1 },
  );

  const defsCompras = [
    { dias: -70, fornecedorId: 1, itens: [[2, 20, 112.0], [1, 100, 20.8]], status: 'RECEBIDA', parcelas: [{ venc: -60, pago: -59 }, { venc: -30, pago: -29 }] },
    { dias: -52, fornecedorId: 1, itens: [[3, 30, 26.9]], status: 'CANCELADA', parcelas: [] },
    { dias: -45, fornecedorId: 2, itens: [[5, 6, 535.0], [6, 4, 382.0]], status: 'RECEBIDA', parcelas: [{ venc: -35, pago: -34 }, { venc: 6, pago: null }] },
    { dias: -18, fornecedorId: 4, itens: [[7, 5, 715.0], [12, 10, 240.0]], status: 'ENVIADA', parcelas: [] },
    { dias: -5, fornecedorId: 3, itens: [[9, 40, 23.5], [10, 30, 14.8]], status: 'RASCUNHO', parcelas: [] },
  ];

  const compras = [];
  const contasPagar = [];
  let contaPagarSeq = 1;

  defsCompras.forEach((def, idx) => {
    const id = idx + 1;
    const numero = 501 + idx;
    const itens = def.itens.map(([produtoId, quantidade, custoUnitario]) => ({
      produtoId,
      produtoNome: produtoPorId.get(produtoId).nome,
      quantidade,
      custoUnitario,
      subtotal: round2(quantidade * custoUnitario),
    }));
    const total = round2(itens.reduce((a, i) => a + i.subtotal, 0));
    compras.push({ id, numero, fornecedorId: def.fornecedorId, status: def.status, itens, total, criadoEm: ts(def.dias, 10) });

    if (def.parcelas.length) {
      const valores = dividirParcelas(total, def.parcelas.length, dia(def.parcelas[0].venc));
      def.parcelas.forEach((parc, i) => {
        contasPagar.push({
          id: contaPagarSeq++,
          descricao: `Compra ${numero}`,
          valor: valores[i].valor,
          vencimento: dia(parc.venc),
          status: parc.pago !== null ? 'PAGA' : 'ABERTA',
          pagoEm: parc.pago !== null ? dia(parc.pago) : null,
          formaPagamento: parc.pago !== null ? 'TRANSFERENCIA' : null,
          origemTipo: 'COMPRA',
          origemId: id,
          parcelaNumero: i + 1,
          totalParcelas: def.parcelas.length,
        });
      });
    }
  });

  contasPagar.push(
    { id: contaPagarSeq++, descricao: 'Aluguel do galpão', valor: 2800.0, vencimento: dia(-33), status: 'PAGA', pagoEm: dia(-32), formaPagamento: 'BOLETO', origemTipo: 'MANUAL', origemId: null, parcelaNumero: 1, totalParcelas: 1 },
    { id: contaPagarSeq++, descricao: 'Energia elétrica', valor: 412.37, vencimento: dia(-11), status: 'PAGA', pagoEm: dia(-10), formaPagamento: 'BOLETO', origemTipo: 'MANUAL', origemId: null, parcelaNumero: 1, totalParcelas: 1 },
    { id: contaPagarSeq++, descricao: 'Internet fibra', valor: 199.9, vencimento: dia(-21), status: 'PAGA', pagoEm: dia(-20), formaPagamento: 'PIX', origemTipo: 'MANUAL', origemId: null, parcelaNumero: 1, totalParcelas: 1 },
    { id: contaPagarSeq++, descricao: 'Aluguel do galpão', valor: 2800.0, vencimento: dia(5), status: 'ABERTA', pagoEm: null, formaPagamento: null, origemTipo: 'MANUAL', origemId: null, parcelaNumero: 1, totalParcelas: 1 },
    { id: contaPagarSeq++, descricao: 'Contabilidade mensal', valor: 950.0, vencimento: dia(12), status: 'ABERTA', pagoEm: null, formaPagamento: null, origemTipo: 'MANUAL', origemId: null, parcelaNumero: 1, totalParcelas: 1 },
  );

  // Movimentações coerentes com os saldos: entrada inicial cobre o saldo
  // atual somado ao que saiu em pedidos confirmados e descontado o que
  // entrou pelas compras recebidas.
  const movimentacoes = [];
  let movSeq = 1;
  const vendidoPorProduto = new Map();
  pedidos
    .filter((p) => ['CONFIRMADO', 'FATURADO', 'ENTREGUE'].includes(p.status))
    .forEach((p) => p.itens.forEach((i) => vendidoPorProduto.set(i.produtoId, (vendidoPorProduto.get(i.produtoId) || 0) + i.quantidade)));
  const compradoPorProduto = new Map();
  compras
    .filter((c) => c.status === 'RECEBIDA')
    .forEach((c) => c.itens.forEach((i) => compradoPorProduto.set(i.produtoId, (compradoPorProduto.get(i.produtoId) || 0) + i.quantidade)));

  produtos.forEach((p) => {
    const inicial = p.estoqueAtual + (vendidoPorProduto.get(p.id) || 0) - (compradoPorProduto.get(p.id) || 0);
    movimentacoes.push({
      id: movSeq++,
      produtoId: p.id,
      tipo: 'ENTRADA',
      quantidade: inicial,
      custoUnitario: p.custoMedio,
      motivo: 'Estoque inicial',
      criadoEm: ts(-95, 8),
    });
  });
  compras
    .filter((c) => c.status === 'RECEBIDA')
    .forEach((c) => {
      c.itens.forEach((i) => {
        movimentacoes.push({
          id: movSeq++,
          produtoId: i.produtoId,
          tipo: 'ENTRADA',
          quantidade: i.quantidade,
          custoUnitario: i.custoUnitario,
          motivo: `Compra ${c.numero}`,
          criadoEm: ts(Math.round((new Date(c.criadoEm) - addDays(hoje, 0)) / 86400000) + 3, 14),
        });
      });
    });
  pedidos
    .filter((p) => ['CONFIRMADO', 'FATURADO', 'ENTREGUE'].includes(p.status))
    .forEach((p) => {
      p.itens.forEach((i) => {
        movimentacoes.push({
          id: movSeq++,
          produtoId: i.produtoId,
          tipo: 'SAIDA',
          quantidade: i.quantidade,
          custoUnitario: null,
          motivo: `Pedido ${p.numero}`,
          criadoEm: p.criadoEm,
        });
      });
    });

  const auditoria = [
    { id: 1, entidade: 'PEDIDO', entidadeId: 13, acao: 'CONFIRMADO', detalhe: 'Pedido 1013 confirmado e estoque baixado', usuario: 'Juliana Almeida', em: ts(-2, 11) },
    { id: 2, entidade: 'PEDIDO', entidadeId: 11, acao: 'FATURADO', detalhe: 'Pedido 1011 faturado em 1 parcela', usuario: 'Juliana Almeida', em: ts(-8, 16) },
    { id: 3, entidade: 'COMPRA', entidadeId: 4, acao: 'ENVIADA', detalhe: 'Compra 504 enviada ao fornecedor', usuario: 'Pedro Santos', em: ts(-17, 9) },
    { id: 4, entidade: 'PRODUTO', entidadeId: 10, acao: 'ATUALIZADO', detalhe: 'Estoque mínimo de Pasta suspensa ajustado para 20', usuario: 'Pedro Santos', em: ts(-25, 13) },
    { id: 5, entidade: 'CLIENTE', entidadeId: 8, acao: 'CRIADO', detalhe: 'Cliente Diego Martins cadastrado', usuario: 'Juliana Almeida', em: ts(-64, 10) },
  ];

  return {
    usuarios,
    clientes,
    fornecedores,
    produtos,
    movimentacoes,
    pedidos,
    compras,
    contasReceber,
    contasPagar,
    auditoria,
    seq: {
      usuario: usuarios.length + 1,
      cliente: clientes.length + 1,
      fornecedor: fornecedores.length + 1,
      produto: produtos.length + 1,
      movimentacao: movSeq,
      pedido: pedidos.length + 1,
      numeroPedido: 1001 + pedidos.length,
      compra: compras.length + 1,
      numeroCompra: 501 + compras.length,
      contaReceber: contaReceberSeq,
      contaPagar: contaPagarSeq,
      auditoria: auditoria.length + 1,
      desafio: 1,
    },
  };
}
