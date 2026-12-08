// Camada de dados mock do modo de demonstração (GitHub Pages).
// Espelha o CONTRATO-API.md em memória: mesmas rotas, formatos (Spring Page,
// ProblemDetail via ApiError), papéis e regras de negócio principais
// (máquinas de estado, baixa de estoque, custo médio ponderado, parcelas).
// Nada aqui é segurança real: senhas ficam em texto no seed fictício e o 2FA
// aceita qualquer código de 6 dígitos — a interface avisa isso com clareza.

import { ApiError } from '../api/client.js';
import { addMonthsIso, buildSeed, dividirParcelas, isoDate, round2 } from './demoSeed.js';

let db = null;
const desafios = new Map(); // desafioToken -> usuarioId

function getDb() {
  if (!db) db = buildSeed();
  return db;
}

/** Reinicia o banco em memória (usado pelos testes). */
export function resetDemoDb() {
  db = buildSeed();
  desafios.clear();
  return db;
}

function erro(status, mensagem, fieldErrors = []) {
  return new ApiError(status, mensagem, fieldErrors);
}

function hoje() {
  return isoDate(new Date());
}

function agora() {
  return new Date().toISOString();
}

function usuarioPublico(u) {
  return { id: u.id, nome: u.nome, email: u.email, papel: u.papel };
}

/** O token demo carrega o id do usuário (fictício, só para a sessão sobreviver ao reload). */
function emitirToken(usuarioId) {
  return `demo-token-u${usuarioId}`;
}

function usuarioDoToken(token) {
  const m = String(token || '').match(/^demo-token-u(\d+)$/);
  if (!m) return null;
  const u = getDb().usuarios.find((x) => x.id === Number(m[1]));
  return u && u.ativo !== false ? u : null;
}

function exigirUsuario(token) {
  const u = usuarioDoToken(token);
  if (!u) throw erro(401, 'Sessão expirada ou credenciais inválidas. Faça login novamente.');
  return u;
}

function exigirPapel(usuario, papeis) {
  if (!papeis.includes(usuario.papel)) throw erro(403, 'Você não tem permissão para esta ação.');
}

function auditar(entidade, entidadeId, acao, detalhe, usuario) {
  const d = getDb();
  d.auditoria.unshift({
    id: d.seq.auditoria++,
    entidade,
    entidadeId,
    acao,
    detalhe,
    usuario: usuario?.nome || 'Sistema',
    em: agora(),
  });
}

// ---------- paginação / ordenação (formato Spring Page) ----------

function comparar(a, b) {
  const na = Number(a);
  const nb = Number(b);
  const aNum = a !== null && a !== undefined && a !== '' && !Number.isNaN(na);
  const bNum = b !== null && b !== undefined && b !== '' && !Number.isNaN(nb);
  if (aNum && bNum) return na - nb;
  return String(a ?? '').localeCompare(String(b ?? ''), 'pt-BR');
}

function ordenar(rows, sortParam) {
  if (!sortParam) return rows;
  const [campo, dir] = String(sortParam).split(',');
  const fator = dir === 'desc' ? -1 : 1;
  return [...rows].sort((x, y) => comparar(x?.[campo], y?.[campo]) * fator);
}

function paginar(rows, query) {
  const page = Math.max(0, Number(query.get('page')) || 0);
  const size = Math.max(1, Number(query.get('size')) || 20);
  const totalElements = rows.length;
  const totalPages = Math.max(1, Math.ceil(totalElements / size));
  const content = rows.slice(page * size, page * size + size);
  return { content, totalElements, totalPages, number: page, size };
}

function normalizarTexto(v) {
  return String(v ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

// ---------- visões públicas das entidades ----------

function pessoaPublica(p) {
  return { ...p, endereco: { ...(p.endereco || {}) } };
}

function produtoPublico(p) {
  return { ...p };
}

function pedidoPublico(p) {
  const cliente = getDb().clientes.find((c) => c.id === p.clienteId);
  return {
    ...p,
    cliente: cliente ? { id: cliente.id, nome: cliente.nome } : { id: p.clienteId, nome: '—' },
    itens: p.itens.map((i) => ({ ...i })),
    historico: p.historico.map((h) => ({ ...h })),
  };
}

function compraPublica(c) {
  const fornecedor = getDb().fornecedores.find((f) => f.id === c.fornecedorId);
  return {
    ...c,
    fornecedor: fornecedor ? { id: fornecedor.id, nome: fornecedor.nome } : { id: c.fornecedorId, nome: '—' },
    itens: c.itens.map((i) => ({ ...i })),
  };
}

/** VENCIDA é derivada: conta aberta com vencimento passado. */
function statusConta(c) {
  if (c.status === 'ABERTA' && c.vencimento < hoje()) return 'VENCIDA';
  return c.status;
}

function contaPublica(c) {
  return { ...c, status: statusConta(c) };
}

// ---------- auth ----------

function criarDesafio(usuarioId) {
  const token = `demo-desafio-${getDb().seq.desafio++}`;
  desafios.set(token, usuarioId);
  return token;
}

function usuarioDoDesafio(desafioToken) {
  const id = desafios.get(desafioToken);
  const u = id ? getDb().usuarios.find((x) => x.id === id) : null;
  if (!u) throw erro(401, 'Desafio de verificação expirado. Faça login novamente.');
  return u;
}

function concluirLogin(u, desafioToken) {
  desafios.delete(desafioToken);
  return {
    token: emitirToken(u.id),
    tipo: 'Bearer',
    usuario: usuarioPublico(u),
    requer2fa: false,
    requerConfigurar2fa: false,
    desafioToken: null,
  };
}

function validarCodigoDemo(codigo) {
  if (!/^\d{6}$/.test(String(codigo || ''))) {
    throw erro(401, 'Código incorreto. Na demonstração, informe qualquer código de 6 dígitos.');
  }
}

const auth = {
  registro(body) {
    const nome = String(body?.nome || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();
    const senha = String(body?.senha || '');
    if (nome.length < 2) throw erro(400, 'Informe seu nome.', [{ campo: 'nome', mensagem: 'Informe seu nome.' }]);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw erro(400, 'Informe um e-mail válido.', [{ campo: 'email', mensagem: 'Informe um e-mail válido.' }]);
    if (senha.length < 8) throw erro(400, 'A senha deve ter ao menos 8 caracteres.', [{ campo: 'senha', mensagem: 'A senha deve ter ao menos 8 caracteres.' }]);
    const d = getDb();
    if (d.usuarios.some((u) => u.email.toLowerCase() === email)) {
      throw erro(409, 'Já existe uma conta com este e-mail.');
    }
    const u = { id: d.seq.usuario++, nome, email, senha, papel: 'ADMIN', ativo: true, doisFatoresAtivo: false, secret2fa: null };
    d.usuarios.push(u);
    auditar('USUARIO', u.id, 'CRIADO', `Conta de ${nome} criada (demonstração)`, u);
    return { usuario: usuarioPublico(u), requerConfigurar2fa: true, desafioToken: criarDesafio(u.id) };
  },

  login(body) {
    const email = String(body?.email || '').trim().toLowerCase();
    const senha = String(body?.senha || '');
    const u = getDb().usuarios.find((x) => x.email.toLowerCase() === email);
    if (!u || u.senha !== senha || u.ativo === false) {
      throw erro(401, 'E-mail ou senha incorretos.');
    }
    return {
      token: null,
      tipo: 'Bearer',
      usuario: usuarioPublico(u),
      requer2fa: u.doisFatoresAtivo,
      requerConfigurar2fa: !u.doisFatoresAtivo,
      desafioToken: criarDesafio(u.id),
    };
  },

  configurar2fa(body) {
    const u = usuarioDoDesafio(body?.desafioToken);
    if (u.doisFatoresAtivo) throw erro(409, 'A verificação em duas etapas já está ativa para esta conta.');
    // Chave fictícia de demonstração (Base32), igual para todos: não protege nada.
    u.secret2fa = 'DEMOSTRACAO234567';
    return {
      secret: u.secret2fa,
      otpauthUrl: `otpauth://totp/Empresa360:${encodeURIComponent(u.email)}?secret=${u.secret2fa}&issuer=Empresa360`,
    };
  },

  ativar2fa(body) {
    const u = usuarioDoDesafio(body?.desafioToken);
    validarCodigoDemo(body?.codigo);
    u.doisFatoresAtivo = true;
    return concluirLogin(u, body.desafioToken);
  },

  verificar2fa(body) {
    const u = usuarioDoDesafio(body?.desafioToken);
    validarCodigoDemo(body?.codigo);
    return concluirLogin(u, body.desafioToken);
  },
};

// ---------- pessoas (clientes/fornecedores) ----------

function listarPessoas(colecao, query) {
  const busca = normalizarTexto(query.get('busca') || '');
  let rows = getDb()[colecao];
  if (busca) {
    rows = rows.filter(
      (p) => normalizarTexto(p.nome).includes(busca) || String(p.documento || '').includes(busca.replace(/\D/g, '') || ' '),
    );
  }
  return paginar(ordenar(rows.map(pessoaPublica), query.get('sort') || 'nome,asc'), query);
}

function salvarPessoa(colecao, entidade, body, id, usuario) {
  const d = getDb();
  const nome = String(body?.nome || '').trim();
  if (nome.length < 2) throw erro(400, 'Informe o nome.', [{ campo: 'nome', mensagem: 'Informe o nome.' }]);
  const dados = {
    nome,
    documento: String(body?.documento || '').replace(/\D/g, ''),
    tipoPessoa: body?.tipoPessoa === 'JURIDICA' ? 'JURIDICA' : 'FISICA',
    email: body?.email || '',
    telefone: body?.telefone || '',
    endereco: {
      logradouro: body?.endereco?.logradouro || '',
      numero: body?.endereco?.numero || '',
      complemento: body?.endereco?.complemento || '',
      bairro: body?.endereco?.bairro || '',
      cidade: body?.endereco?.cidade || '',
      uf: body?.endereco?.uf || '',
      cep: body?.endereco?.cep || '',
    },
  };
  if (id) {
    const atual = d[colecao].find((p) => p.id === id);
    if (!atual) throw erro(404, 'Registro não encontrado.');
    Object.assign(atual, dados);
    auditar(entidade, id, 'ATUALIZADO', `${nome} atualizado`, usuario);
    return pessoaPublica(atual);
  }
  const novo = { id: d.seq[colecao === 'clientes' ? 'cliente' : 'fornecedor']++, ...dados, ativo: true, criadoEm: agora() };
  d[colecao].push(novo);
  auditar(entidade, novo.id, 'CRIADO', `${nome} cadastrado`, usuario);
  return pessoaPublica(novo);
}

// ---------- produtos e estoque ----------

function listarProdutos(query) {
  const busca = normalizarTexto(query.get('busca') || '');
  const abaixoMinimo = query.get('abaixoMinimo') === 'true';
  let rows = getDb().produtos;
  if (busca) rows = rows.filter((p) => normalizarTexto(p.nome).includes(busca) || normalizarTexto(p.sku).includes(busca));
  if (abaixoMinimo) rows = rows.filter((p) => p.estoqueAtual <= p.estoqueMinimo);
  return paginar(ordenar(rows.map(produtoPublico), query.get('sort') || 'nome,asc'), query);
}

function salvarProduto(body, id, usuario) {
  const d = getDb();
  const sku = String(body?.sku || '').trim();
  const nome = String(body?.nome || '').trim();
  const precoVenda = Number(body?.precoVenda);
  if (!sku) throw erro(400, 'Informe o SKU.', [{ campo: 'sku', mensagem: 'Informe o SKU.' }]);
  if (!nome) throw erro(400, 'Informe o nome do produto.', [{ campo: 'nome', mensagem: 'Informe o nome do produto.' }]);
  if (Number.isNaN(precoVenda) || precoVenda < 0) throw erro(400, 'Informe um preço válido.', [{ campo: 'precoVenda', mensagem: 'Informe um preço válido (≥ 0).' }]);
  if (d.produtos.some((p) => p.sku.toLowerCase() === sku.toLowerCase() && p.id !== id)) {
    throw erro(409, 'Já existe um produto com este SKU.');
  }
  const dados = {
    sku,
    nome,
    descricao: body?.descricao || '',
    precoVenda: round2(precoVenda),
    estoqueMinimo: Math.max(0, Number(body?.estoqueMinimo) || 0),
    unidade: body?.unidade || 'UN',
  };
  if (id) {
    const atual = d.produtos.find((p) => p.id === id);
    if (!atual) throw erro(404, 'Produto não encontrado.');
    Object.assign(atual, dados);
    auditar('PRODUTO', id, 'ATUALIZADO', `${nome} atualizado`, usuario);
    return produtoPublico(atual);
  }
  const novo = { id: d.seq.produto++, ...dados, custoMedio: 0, estoqueAtual: 0, ativo: true };
  d.produtos.push(novo);
  auditar('PRODUTO', novo.id, 'CRIADO', `${nome} cadastrado`, usuario);
  return produtoPublico(novo);
}

function registrarMovimentacao(produto, tipo, quantidade, custoUnitario, motivo, usuario) {
  const d = getDb();
  const mov = {
    id: d.seq.movimentacao++,
    produtoId: produto.id,
    tipo,
    quantidade,
    custoUnitario: custoUnitario ?? null,
    motivo: motivo || '',
    criadoEm: agora(),
  };
  d.movimentacoes.push(mov);
  return mov;
}

function movimentarEstoque(produtoId, body, usuario) {
  const d = getDb();
  const produto = d.produtos.find((p) => p.id === produtoId);
  if (!produto) throw erro(404, 'Produto não encontrado.');
  const tipo = body?.tipo;
  const quantidade = Number(body?.quantidade);
  if (!['ENTRADA', 'SAIDA', 'AJUSTE'].includes(tipo)) throw erro(400, 'Tipo de movimentação inválido.');
  if (Number.isNaN(quantidade) || quantidade <= 0) throw erro(400, 'Informe uma quantidade maior que zero.');

  if (tipo === 'ENTRADA') {
    const custo = Number(body?.custoUnitario);
    if (body?.custoUnitario === undefined || Number.isNaN(custo) || custo < 0) {
      throw erro(400, 'O custo unitário é obrigatório na entrada.', [{ campo: 'custoUnitario', mensagem: 'O custo unitário é obrigatório na entrada.' }]);
    }
    const saldoAnterior = produto.estoqueAtual;
    produto.custoMedio = saldoAnterior + quantidade > 0
      ? round2((saldoAnterior * produto.custoMedio + quantidade * custo) / (saldoAnterior + quantidade))
      : round2(custo);
    produto.estoqueAtual = round2(saldoAnterior + quantidade);
    const mov = registrarMovimentacao(produto, tipo, quantidade, round2(custo), body?.motivo, usuario);
    auditar('PRODUTO', produto.id, 'MOVIMENTACAO', `Entrada de ${quantidade} ${produto.unidade} em ${produto.nome}`, usuario);
    return mov;
  }
  if (tipo === 'SAIDA') {
    if (quantidade > produto.estoqueAtual) {
      throw erro(409, `Estoque insuficiente: saldo atual de ${produto.estoqueAtual} ${produto.unidade}.`);
    }
    produto.estoqueAtual = round2(produto.estoqueAtual - quantidade);
    const mov = registrarMovimentacao(produto, tipo, quantidade, null, body?.motivo, usuario);
    auditar('PRODUTO', produto.id, 'MOVIMENTACAO', `Saída de ${quantidade} ${produto.unidade} em ${produto.nome}`, usuario);
    return mov;
  }
  // AJUSTE: a quantidade informada é o saldo final contado.
  produto.estoqueAtual = round2(quantidade);
  const mov = registrarMovimentacao(produto, tipo, quantidade, null, body?.motivo, usuario);
  auditar('PRODUTO', produto.id, 'MOVIMENTACAO', `Ajuste de inventário de ${produto.nome} para ${quantidade} ${produto.unidade}`, usuario);
  return mov;
}

// ---------- pedidos ----------

function validarItensPedido(itensBody) {
  if (!Array.isArray(itensBody) || itensBody.length === 0) throw erro(400, 'Adicione pelo menos um item.');
  const d = getDb();
  return itensBody.map((item) => {
    const produto = d.produtos.find((p) => p.id === Number(item.produtoId));
    if (!produto) throw erro(422, 'Produto do item não encontrado.');
    if (produto.ativo === false) throw erro(422, `O produto ${produto.nome} está inativo.`);
    const quantidade = Number(item.quantidade);
    if (Number.isNaN(quantidade) || quantidade <= 0) throw erro(400, 'A quantidade de cada item deve ser maior que zero.');
    return { produto, quantidade };
  });
}

function criarPedido(body, usuario) {
  const d = getDb();
  const cliente = d.clientes.find((c) => c.id === Number(body?.clienteId));
  if (!cliente) throw erro(422, 'Selecione um cliente válido.');
  const desconto = Number(body?.descontoPercentual) || 0;
  const maxDesconto = usuario.papel === 'ADMIN' ? 30 : usuario.papel === 'VENDEDOR' ? 10 : 0;
  if (desconto < 0 || desconto > maxDesconto) {
    throw erro(422, `Seu perfil permite desconto de até ${maxDesconto}%.`);
  }
  const itens = validarItensPedido(body?.itens).map(({ produto, quantidade }) => ({
    produtoId: produto.id,
    produtoNome: produto.nome,
    quantidade,
    precoUnitario: produto.precoVenda,
    subtotal: round2(quantidade * produto.precoVenda),
  }));
  const subtotal = round2(itens.reduce((a, i) => a + i.subtotal, 0));
  const descontoValor = round2((subtotal * desconto) / 100);
  const pedido = {
    id: d.seq.pedido++,
    numero: d.seq.numeroPedido++,
    clienteId: cliente.id,
    status: 'RASCUNHO',
    itens,
    subtotal,
    descontoPercentual: desconto,
    descontoValor,
    total: round2(subtotal - descontoValor),
    observacao: body?.observacao || '',
    criadoEm: agora(),
    historico: [{ statusAnterior: null, statusNovo: 'RASCUNHO', em: agora(), por: usuario.nome }],
  };
  d.pedidos.push(pedido);
  auditar('PEDIDO', pedido.id, 'CRIADO', `Pedido ${pedido.numero} criado para ${cliente.nome}`, usuario);
  return pedidoPublico(pedido);
}

function transicionarPedido(pedido, novoStatus, usuario) {
  pedido.historico.push({ statusAnterior: pedido.status, statusNovo: novoStatus, em: agora(), por: usuario.nome });
  pedido.status = novoStatus;
}

function acaoPedido(id, acao, body, usuario) {
  const d = getDb();
  const pedido = d.pedidos.find((p) => p.id === id);
  if (!pedido) throw erro(404, 'Pedido não encontrado.');
  const transicaoInvalida = () => erro(409, `Não é possível ${acao} um pedido com status ${pedido.status}.`);

  if (acao === 'confirmar') {
    if (pedido.status !== 'RASCUNHO') throw transicaoInvalida();
    for (const item of pedido.itens) {
      const produto = d.produtos.find((p) => p.id === item.produtoId);
      if (!produto || item.quantidade > produto.estoqueAtual) {
        throw erro(409, `Estoque insuficiente para ${item.produtoNome}: saldo de ${produto?.estoqueAtual ?? 0}.`);
      }
    }
    pedido.itens.forEach((item) => {
      const produto = d.produtos.find((p) => p.id === item.produtoId);
      produto.estoqueAtual = round2(produto.estoqueAtual - item.quantidade);
      registrarMovimentacao(produto, 'SAIDA', item.quantidade, null, `Pedido ${pedido.numero}`, usuario);
    });
    transicionarPedido(pedido, 'CONFIRMADO', usuario);
    auditar('PEDIDO', pedido.id, 'CONFIRMADO', `Pedido ${pedido.numero} confirmado e estoque baixado`, usuario);
    return pedidoPublico(pedido);
  }

  if (acao === 'faturar') {
    if (pedido.status !== 'CONFIRMADO') throw transicaoInvalida();
    const parcelas = dividirParcelas(pedido.total, body?.parcelas, body?.primeiroVencimento || hoje());
    parcelas.forEach((parc) => {
      d.contasReceber.push({
        id: d.seq.contaReceber++,
        descricao: `Pedido ${pedido.numero}`,
        valor: parc.valor,
        vencimento: parc.vencimento,
        status: 'ABERTA',
        pagoEm: null,
        formaPagamento: null,
        origemTipo: 'PEDIDO',
        origemId: pedido.id,
        parcelaNumero: parc.parcelaNumero,
        totalParcelas: parc.totalParcelas,
      });
    });
    transicionarPedido(pedido, 'FATURADO', usuario);
    auditar('PEDIDO', pedido.id, 'FATURADO', `Pedido ${pedido.numero} faturado em ${parcelas.length} parcela(s)`, usuario);
    return pedidoPublico(pedido);
  }

  if (acao === 'entregar') {
    if (pedido.status !== 'FATURADO') throw transicaoInvalida();
    transicionarPedido(pedido, 'ENTREGUE', usuario);
    auditar('PEDIDO', pedido.id, 'ENTREGUE', `Pedido ${pedido.numero} entregue`, usuario);
    return pedidoPublico(pedido);
  }

  if (acao === 'cancelar') {
    if (!['RASCUNHO', 'CONFIRMADO', 'FATURADO'].includes(pedido.status)) throw transicaoInvalida();
    const contasDoPedido = d.contasReceber.filter((c) => c.origemTipo === 'PEDIDO' && c.origemId === pedido.id);
    if (contasDoPedido.some((c) => c.status === 'PAGA')) {
      throw erro(409, 'Este pedido tem parcela já paga. Faça o estorno financeiro antes de cancelar.');
    }
    if (['CONFIRMADO', 'FATURADO'].includes(pedido.status)) {
      pedido.itens.forEach((item) => {
        const produto = d.produtos.find((p) => p.id === item.produtoId);
        if (produto) {
          produto.estoqueAtual = round2(produto.estoqueAtual + item.quantidade);
          registrarMovimentacao(produto, 'ENTRADA', item.quantidade, produto.custoMedio, `Estorno do pedido ${pedido.numero}`, usuario);
        }
      });
    }
    contasDoPedido.forEach((c) => {
      if (c.status === 'ABERTA') c.status = 'CANCELADA';
    });
    transicionarPedido(pedido, 'CANCELADO', usuario);
    auditar('PEDIDO', pedido.id, 'CANCELADO', `Pedido ${pedido.numero} cancelado`, usuario);
    return pedidoPublico(pedido);
  }

  throw erro(404, 'Ação não encontrada.');
}

// ---------- compras ----------

function criarCompra(body, usuario) {
  const d = getDb();
  const fornecedor = d.fornecedores.find((f) => f.id === Number(body?.fornecedorId));
  if (!fornecedor) throw erro(422, 'Selecione um fornecedor válido.');
  if (!Array.isArray(body?.itens) || body.itens.length === 0) throw erro(400, 'Adicione pelo menos um item.');
  const itens = body.itens.map((item) => {
    const produto = d.produtos.find((p) => p.id === Number(item.produtoId));
    if (!produto) throw erro(422, 'Produto do item não encontrado.');
    const quantidade = Number(item.quantidade);
    const custoUnitario = Number(item.custoUnitario);
    if (Number.isNaN(quantidade) || quantidade <= 0) throw erro(400, 'A quantidade de cada item deve ser maior que zero.');
    if (Number.isNaN(custoUnitario) || custoUnitario < 0) throw erro(400, 'Informe o custo unitário de cada item.');
    return { produtoId: produto.id, produtoNome: produto.nome, quantidade, custoUnitario: round2(custoUnitario), subtotal: round2(quantidade * custoUnitario) };
  });
  const compra = {
    id: d.seq.compra++,
    numero: d.seq.numeroCompra++,
    fornecedorId: fornecedor.id,
    status: 'RASCUNHO',
    itens,
    total: round2(itens.reduce((a, i) => a + i.subtotal, 0)),
    criadoEm: agora(),
  };
  d.compras.push(compra);
  auditar('COMPRA', compra.id, 'CRIADA', `Compra ${compra.numero} criada para ${fornecedor.nome}`, usuario);
  return compraPublica(compra);
}

function acaoCompra(id, acao, body, usuario) {
  const d = getDb();
  const compra = d.compras.find((c) => c.id === id);
  if (!compra) throw erro(404, 'Compra não encontrada.');
  const transicaoInvalida = () => erro(409, `Não é possível ${acao} uma compra com status ${compra.status}.`);

  if (acao === 'enviar') {
    if (compra.status !== 'RASCUNHO') throw transicaoInvalida();
    compra.status = 'ENVIADA';
    auditar('COMPRA', compra.id, 'ENVIADA', `Compra ${compra.numero} enviada ao fornecedor`, usuario);
    return compraPublica(compra);
  }
  if (acao === 'receber') {
    if (compra.status !== 'ENVIADA') throw transicaoInvalida();
    compra.itens.forEach((item) => {
      const produto = d.produtos.find((p) => p.id === item.produtoId);
      if (!produto) return;
      const saldoAnterior = produto.estoqueAtual;
      produto.custoMedio = saldoAnterior + item.quantidade > 0
        ? round2((saldoAnterior * produto.custoMedio + item.quantidade * item.custoUnitario) / (saldoAnterior + item.quantidade))
        : round2(item.custoUnitario);
      produto.estoqueAtual = round2(saldoAnterior + item.quantidade);
      registrarMovimentacao(produto, 'ENTRADA', item.quantidade, item.custoUnitario, `Compra ${compra.numero}`, usuario);
    });
    dividirParcelas(compra.total, body?.parcelas, body?.primeiroVencimento || hoje()).forEach((parc) => {
      d.contasPagar.push({
        id: d.seq.contaPagar++,
        descricao: `Compra ${compra.numero}`,
        valor: parc.valor,
        vencimento: parc.vencimento,
        status: 'ABERTA',
        pagoEm: null,
        formaPagamento: null,
        origemTipo: 'COMPRA',
        origemId: compra.id,
        parcelaNumero: parc.parcelaNumero,
        totalParcelas: parc.totalParcelas,
      });
    });
    compra.status = 'RECEBIDA';
    auditar('COMPRA', compra.id, 'RECEBIDA', `Compra ${compra.numero} recebida e estoque atualizado`, usuario);
    return compraPublica(compra);
  }
  if (acao === 'cancelar') {
    if (!['RASCUNHO', 'ENVIADA'].includes(compra.status)) throw transicaoInvalida();
    compra.status = 'CANCELADA';
    auditar('COMPRA', compra.id, 'CANCELADA', `Compra ${compra.numero} cancelada`, usuario);
    return compraPublica(compra);
  }
  throw erro(404, 'Ação não encontrada.');
}

// ---------- financeiro ----------

function colecaoContas(tipo) {
  return tipo === 'receber' ? getDb().contasReceber : getDb().contasPagar;
}

function listarContas(tipo, query) {
  const status = query.get('status') || '';
  const de = query.get('de') || '';
  const ate = query.get('ate') || '';
  let rows = colecaoContas(tipo).map(contaPublica);
  if (status) rows = rows.filter((c) => c.status === status);
  if (de) rows = rows.filter((c) => c.vencimento >= de);
  if (ate) rows = rows.filter((c) => c.vencimento <= ate);
  return paginar(ordenar(rows, query.get('sort') || 'vencimento,asc'), query);
}

function lancarConta(tipo, body, usuario) {
  const descricao = String(body?.descricao || '').trim();
  const valor = Number(body?.valor);
  const vencimento = String(body?.vencimento || '');
  if (!descricao) throw erro(400, 'Descreva o lançamento.', [{ campo: 'descricao', mensagem: 'Descreva o lançamento.' }]);
  if (Number.isNaN(valor) || valor <= 0) throw erro(400, 'Informe um valor maior que zero.', [{ campo: 'valor', mensagem: 'Informe um valor maior que zero.' }]);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(vencimento)) throw erro(400, 'Informe o vencimento.', [{ campo: 'vencimento', mensagem: 'Informe o vencimento.' }]);
  const d = getDb();
  const conta = {
    id: tipo === 'receber' ? d.seq.contaReceber++ : d.seq.contaPagar++,
    descricao,
    valor: round2(valor),
    vencimento,
    status: 'ABERTA',
    pagoEm: null,
    formaPagamento: null,
    origemTipo: 'MANUAL',
    origemId: null,
    parcelaNumero: 1,
    totalParcelas: 1,
  };
  colecaoContas(tipo).push(conta);
  auditar(tipo === 'receber' ? 'CONTA_RECEBER' : 'CONTA_PAGAR', conta.id, 'CRIADA', `Lançamento manual: ${descricao}`, usuario);
  return contaPublica(conta);
}

function baixarConta(tipo, id, body, usuario) {
  const conta = colecaoContas(tipo).find((c) => c.id === id);
  if (!conta) throw erro(404, 'Conta não encontrada.');
  if (conta.status !== 'ABERTA') throw erro(409, 'Esta conta já foi baixada ou cancelada.');
  conta.status = 'PAGA';
  conta.pagoEm = body?.pagoEm || hoje();
  conta.formaPagamento = body?.formaPagamento || 'PIX';
  auditar(tipo === 'receber' ? 'CONTA_RECEBER' : 'CONTA_PAGAR', conta.id, 'BAIXADA', `Baixa de "${conta.descricao}"`, usuario);
  return contaPublica(conta);
}

function fluxoCaixa(query) {
  const de = query.get('de') || '';
  const ate = query.get('ate') || '';
  const d = getDb();

  const realizadoMap = new Map();
  const somar = (mapa, mes, campo, valor) => {
    if (!mapa.has(mes)) mapa.set(mes, { mes, entradas: 0, saidas: 0, saldo: 0 });
    mapa.get(mes)[campo] = round2(mapa.get(mes)[campo] + valor);
  };
  const dentro = (data) => (!de || data >= de) && (!ate || data <= ate);

  d.contasReceber.filter((c) => c.status === 'PAGA' && c.pagoEm && dentro(c.pagoEm)).forEach((c) => somar(realizadoMap, c.pagoEm.slice(0, 7), 'entradas', c.valor));
  d.contasPagar.filter((c) => c.status === 'PAGA' && c.pagoEm && dentro(c.pagoEm)).forEach((c) => somar(realizadoMap, c.pagoEm.slice(0, 7), 'saidas', c.valor));

  const previstoMap = new Map();
  d.contasReceber.filter((c) => c.status === 'ABERTA' && dentro(c.vencimento)).forEach((c) => somar(previstoMap, c.vencimento.slice(0, 7), 'entradas', c.valor));
  d.contasPagar.filter((c) => c.status === 'ABERTA' && dentro(c.vencimento)).forEach((c) => somar(previstoMap, c.vencimento.slice(0, 7), 'saidas', c.valor));

  const finalizar = (mapa) =>
    [...mapa.values()]
      .map((m) => ({ ...m, saldo: round2(m.entradas - m.saidas) }))
      .sort((a, b) => a.mes.localeCompare(b.mes));

  return { realizado: finalizar(realizadoMap), previsto: finalizar(previstoMap) };
}

function inadimplencia() {
  const hojeStr = hoje();
  const contas = getDb()
    .contasReceber.filter((c) => c.status === 'ABERTA' && c.vencimento < hojeStr)
    .map((c) => ({
      ...contaPublica(c),
      diasAtraso: Math.round((new Date(`${hojeStr}T00:00:00`) - new Date(`${c.vencimento}T00:00:00`)) / 86400000),
    }))
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  return { contas, total: round2(contas.reduce((a, c) => a + c.valor, 0)) };
}

// ---------- dashboard e relatórios ----------

const STATUS_VENDA = ['CONFIRMADO', 'FATURADO', 'ENTREGUE'];

function dashboardResumo() {
  const d = getDb();
  const mesAtual = hoje().slice(0, 7);
  const vendasDoMes = d.pedidos.filter((p) => STATUS_VENDA.includes(p.status) && p.criadoEm.slice(0, 7) === mesAtual);
  const vendasMes = round2(vendasDoMes.reduce((a, p) => a + p.total, 0));
  const aberto = (contas) => round2(contas.filter((c) => c.status === 'ABERTA').reduce((a, c) => a + c.valor, 0));
  return {
    vendasMes,
    pedidosMes: vendasDoMes.length,
    ticketMedio: vendasDoMes.length ? round2(vendasMes / vendasDoMes.length) : 0,
    contasReceberAbertas: aberto(d.contasReceber),
    contasPagarAbertas: aberto(d.contasPagar),
    produtosAbaixoMinimo: d.produtos.filter((p) => p.ativo !== false && p.estoqueAtual <= p.estoqueMinimo).length,
    totalClientes: d.clientes.filter((c) => c.ativo !== false).length,
    totalProdutos: d.produtos.filter((p) => p.ativo !== false).length,
  };
}

function vendasPorPeriodo(query) {
  const de = query.get('de') || '';
  const ate = query.get('ate') || '';
  const agrupar = query.get('agrupar') || 'MES';
  const mapa = new Map();
  getDb()
    .pedidos.filter((p) => STATUS_VENDA.includes(p.status))
    .forEach((p) => {
      const data = p.criadoEm.slice(0, 10);
      if (de && data < de) return;
      if (ate && data > ate) return;
      const periodo = agrupar === 'DIA' ? data : data.slice(0, 7);
      if (!mapa.has(periodo)) mapa.set(periodo, { periodo, totalVendas: 0, quantidadePedidos: 0 });
      const linha = mapa.get(periodo);
      linha.totalVendas = round2(linha.totalVendas + p.total);
      linha.quantidadePedidos += 1;
    });
  return [...mapa.values()].sort((a, b) => a.periodo.localeCompare(b.periodo));
}

function topProdutos(query) {
  const limite = Math.max(1, Number(query.get('limite')) || 10);
  const mapa = new Map();
  getDb()
    .pedidos.filter((p) => STATUS_VENDA.includes(p.status))
    .forEach((p) =>
      p.itens.forEach((i) => {
        if (!mapa.has(i.produtoId)) mapa.set(i.produtoId, { produtoId: i.produtoId, nome: i.produtoNome, quantidadeVendida: 0, receita: 0 });
        const linha = mapa.get(i.produtoId);
        linha.quantidadeVendida += i.quantidade;
        linha.receita = round2(linha.receita + i.subtotal);
      }),
    );
  return [...mapa.values()].sort((a, b) => b.receita - a.receita).slice(0, limite);
}

function topClientes(query) {
  const limite = Math.max(1, Number(query.get('limite')) || 10);
  const d = getDb();
  const mapa = new Map();
  d.pedidos
    .filter((p) => STATUS_VENDA.includes(p.status))
    .forEach((p) => {
      if (!mapa.has(p.clienteId)) {
        const cliente = d.clientes.find((c) => c.id === p.clienteId);
        mapa.set(p.clienteId, { clienteId: p.clienteId, nome: cliente?.nome || '—', totalComprado: 0, pedidos: 0 });
      }
      const linha = mapa.get(p.clienteId);
      linha.totalComprado = round2(linha.totalComprado + p.total);
      linha.pedidos += 1;
    });
  return [...mapa.values()].sort((a, b) => b.totalComprado - a.totalComprado).slice(0, limite);
}

function contasVencendo(query) {
  const dias = Math.max(0, Number(query.get('dias')) || 7);
  const hojeStr = hoje();
  const limite = isoDate(new Date(new Date(`${hojeStr}T00:00:00`).getTime() + dias * 86400000));
  const d = getDb();
  const coletar = (contas, tipo) =>
    contas
      .filter((c) => c.status === 'ABERTA' && c.vencimento >= hojeStr && c.vencimento <= limite)
      .map((c) => ({ ...contaPublica(c), tipo }));
  return [...coletar(d.contasReceber, 'RECEBER'), ...coletar(d.contasPagar, 'PAGAR')].sort((a, b) =>
    a.vencimento.localeCompare(b.vencimento),
  );
}

// ---------- usuários e auditoria ----------

function listarUsuarios(query) {
  const rows = getDb().usuarios.map((u) => ({ ...usuarioPublico(u), ativo: u.ativo !== false }));
  return paginar(ordenar(rows, query.get('sort') || 'nome,asc'), query);
}

function salvarUsuario(body, id, usuario) {
  const d = getDb();
  const nome = String(body?.nome || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const papel = ['ADMIN', 'FINANCEIRO', 'VENDEDOR', 'ESTOQUE'].includes(body?.papel) ? body.papel : 'VENDEDOR';
  if (!nome) throw erro(400, 'Informe o nome.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw erro(400, 'Informe um e-mail válido.');
  if (d.usuarios.some((u) => u.email.toLowerCase() === email && u.id !== id)) throw erro(409, 'Já existe uma conta com este e-mail.');
  if (id) {
    const atual = d.usuarios.find((u) => u.id === id);
    if (!atual) throw erro(404, 'Usuário não encontrado.');
    atual.nome = nome;
    atual.email = email;
    atual.papel = papel;
    if (body?.senha) atual.senha = String(body.senha);
    auditar('USUARIO', id, 'ATUALIZADO', `Usuário ${nome} atualizado`, usuario);
    return { ...usuarioPublico(atual), ativo: atual.ativo !== false };
  }
  if (!body?.senha || String(body.senha).length < 6) throw erro(400, 'A senha deve ter pelo menos 6 caracteres.');
  const novo = { id: d.seq.usuario++, nome, email, senha: String(body.senha), papel, ativo: true, doisFatoresAtivo: false, secret2fa: null };
  d.usuarios.push(novo);
  auditar('USUARIO', novo.id, 'CRIADO', `Usuário ${nome} criado`, usuario);
  return { ...usuarioPublico(novo), ativo: true };
}

function listarAuditoria(query) {
  const entidade = normalizarTexto(query.get('entidade') || '');
  const entidadeId = query.get('entidadeId') || '';
  let rows = getDb().auditoria;
  if (entidade) rows = rows.filter((a) => normalizarTexto(a.entidade).includes(entidade));
  if (entidadeId) rows = rows.filter((a) => String(a.entidadeId) === String(entidadeId));
  return paginar(ordenar(rows.map((a) => ({ ...a })), query.get('sort') || 'em,desc'), query);
}

// ---------- roteador ----------

export async function demoRequest(method, path, body, token) {
  // Pequena latência para a demonstração se comportar como uma API de verdade
  // (skeletons aparecem); nos testes roda sem espera.
  if (import.meta.env?.MODE !== 'test') {
    await new Promise((resolve) => setTimeout(resolve, 90));
  }

  const [caminho, queryStr] = String(path || '').split('?');
  const query = new URLSearchParams(queryStr || '');
  const partes = caminho.split('/').filter(Boolean);
  const d = getDb();

  // Auth (sem sessão)
  if (method === 'POST' && caminho === '/auth/registro') return auth.registro(body);
  if (method === 'POST' && caminho === '/auth/login') return auth.login(body);
  if (method === 'POST' && caminho === '/auth/2fa/configurar') return auth.configurar2fa(body);
  if (method === 'POST' && caminho === '/auth/2fa/ativar') return auth.ativar2fa(body);
  if (method === 'POST' && caminho === '/auth/2fa/verificar') return auth.verificar2fa(body);

  const usuario = exigirUsuario(token);

  if (method === 'GET' && caminho === '/auth/eu') return usuarioPublico(usuario);

  // Dashboard e relatórios: leitura para todos os papéis autenticados.
  if (method === 'GET' && caminho === '/dashboard/resumo') return dashboardResumo();
  if (method === 'GET' && caminho === '/relatorios/vendas-por-periodo') return vendasPorPeriodo(query);
  if (method === 'GET' && caminho === '/relatorios/top-produtos') return topProdutos(query);
  if (method === 'GET' && caminho === '/relatorios/top-clientes') return topClientes(query);
  if (method === 'GET' && caminho === '/relatorios/contas-vencendo') return contasVencendo(query);
  if (method === 'GET' && caminho === '/estoque/alertas') {
    return d.produtos.filter((p) => p.ativo !== false && p.estoqueAtual <= p.estoqueMinimo).map(produtoPublico);
  }

  // Clientes e fornecedores
  if (partes[0] === 'clientes' || partes[0] === 'fornecedores') {
    const colecao = partes[0];
    const entidade = colecao === 'clientes' ? 'CLIENTE' : 'FORNECEDOR';
    const papeisEscrita = colecao === 'clientes' ? ['ADMIN', 'VENDEDOR'] : ['ADMIN', 'ESTOQUE'];
    if (method === 'GET' && partes.length === 1) return listarPessoas(colecao, query);
    if (method === 'GET' && partes.length === 2) {
      const pessoa = d[colecao].find((p) => p.id === Number(partes[1]));
      if (!pessoa) throw erro(404, 'Registro não encontrado.');
      return pessoaPublica(pessoa);
    }
    exigirPapel(usuario, papeisEscrita);
    if (method === 'POST' && partes.length === 1) return salvarPessoa(colecao, entidade, body, null, usuario);
    if (method === 'PUT' && partes.length === 2) return salvarPessoa(colecao, entidade, body, Number(partes[1]), usuario);
    if (method === 'DELETE' && partes.length === 2) {
      const pessoa = d[colecao].find((p) => p.id === Number(partes[1]));
      if (!pessoa) throw erro(404, 'Registro não encontrado.');
      pessoa.ativo = false;
      auditar(entidade, pessoa.id, 'INATIVADO', `${pessoa.nome} inativado`, usuario);
      return null;
    }
  }

  // Produtos e movimentações
  if (partes[0] === 'produtos') {
    if (method === 'GET' && partes.length === 1) return listarProdutos(query);
    if (method === 'GET' && partes.length === 2) {
      const produto = d.produtos.find((p) => p.id === Number(partes[1]));
      if (!produto) throw erro(404, 'Produto não encontrado.');
      return produtoPublico(produto);
    }
    if (method === 'GET' && partes.length === 3 && partes[2] === 'movimentacoes') {
      const rows = d.movimentacoes
        .filter((m) => m.produtoId === Number(partes[1]))
        .map((m) => ({ ...m }))
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
      return paginar(rows, query);
    }
    exigirPapel(usuario, ['ADMIN', 'ESTOQUE']);
    if (method === 'POST' && partes.length === 1) return salvarProduto(body, null, usuario);
    if (method === 'PUT' && partes.length === 2) return salvarProduto(body, Number(partes[1]), usuario);
    if (method === 'DELETE' && partes.length === 2) {
      const produto = d.produtos.find((p) => p.id === Number(partes[1]));
      if (!produto) throw erro(404, 'Produto não encontrado.');
      produto.ativo = false;
      auditar('PRODUTO', produto.id, 'INATIVADO', `${produto.nome} inativado`, usuario);
      return null;
    }
    if (method === 'POST' && partes.length === 3 && partes[2] === 'movimentacoes') {
      return movimentarEstoque(Number(partes[1]), body, usuario);
    }
  }

  // Pedidos de venda
  if (partes[0] === 'pedidos') {
    if (method === 'GET' && partes.length === 1) {
      const status = query.get('status') || '';
      const clienteId = query.get('clienteId') || '';
      let rows = d.pedidos;
      if (status) rows = rows.filter((p) => p.status === status);
      if (clienteId) rows = rows.filter((p) => String(p.clienteId) === clienteId);
      return paginar(ordenar(rows.map(pedidoPublico), query.get('sort') || 'criadoEm,desc'), query);
    }
    if (method === 'GET' && partes.length === 2) {
      const pedido = d.pedidos.find((p) => p.id === Number(partes[1]));
      if (!pedido) throw erro(404, 'Pedido não encontrado.');
      return pedidoPublico(pedido);
    }
    exigirPapel(usuario, ['ADMIN', 'VENDEDOR']);
    if (method === 'POST' && partes.length === 1) return criarPedido(body, usuario);
    if (method === 'POST' && partes.length === 3) return acaoPedido(Number(partes[1]), partes[2], body, usuario);
  }

  // Compras
  if (partes[0] === 'compras') {
    if (method === 'GET' && partes.length === 1) {
      const status = query.get('status') || '';
      const fornecedorId = query.get('fornecedorId') || '';
      let rows = d.compras;
      if (status) rows = rows.filter((c) => c.status === status);
      if (fornecedorId) rows = rows.filter((c) => String(c.fornecedorId) === fornecedorId);
      return paginar(ordenar(rows.map(compraPublica), query.get('sort') || 'criadoEm,desc'), query);
    }
    if (method === 'GET' && partes.length === 2) {
      const compra = d.compras.find((c) => c.id === Number(partes[1]));
      if (!compra) throw erro(404, 'Compra não encontrada.');
      return compraPublica(compra);
    }
    exigirPapel(usuario, ['ADMIN', 'ESTOQUE']);
    if (method === 'POST' && partes.length === 1) return criarCompra(body, usuario);
    if (method === 'POST' && partes.length === 3) return acaoCompra(Number(partes[1]), partes[2], body, usuario);
  }

  // Financeiro
  if (partes[0] === 'financeiro') {
    if (method === 'GET' && partes[1] === 'fluxo-caixa') return fluxoCaixa(query);
    exigirPapel(usuario, ['ADMIN', 'FINANCEIRO']);
    if (method === 'GET' && partes[1] === 'inadimplencia') return inadimplencia();
    if (partes[1] === 'receber' || partes[1] === 'pagar') {
      if (method === 'GET' && partes.length === 2) return listarContas(partes[1], query);
      if (method === 'POST' && partes.length === 2) return lancarConta(partes[1], body, usuario);
      if (method === 'POST' && partes.length === 4 && partes[3] === 'baixar') return baixarConta(partes[1], Number(partes[2]), body, usuario);
    }
  }

  // Usuários e auditoria (ADMIN)
  if (partes[0] === 'usuarios') {
    exigirPapel(usuario, ['ADMIN']);
    if (method === 'GET' && partes.length === 1) return listarUsuarios(query);
    if (method === 'POST' && partes.length === 1) return salvarUsuario(body, null, usuario);
    if (method === 'PUT' && partes.length === 2) return salvarUsuario(body, Number(partes[1]), usuario);
    if (method === 'PATCH' && partes.length === 3 && partes[2] === 'ativo') {
      const alvo = d.usuarios.find((u) => u.id === Number(partes[1]));
      if (!alvo) throw erro(404, 'Usuário não encontrado.');
      alvo.ativo = Boolean(body?.ativo);
      auditar('USUARIO', alvo.id, alvo.ativo ? 'REATIVADO' : 'DESATIVADO', `Usuário ${alvo.nome} ${alvo.ativo ? 'reativado' : 'desativado'}`, usuario);
      return { ...usuarioPublico(alvo), ativo: alvo.ativo };
    }
  }
  if (partes[0] === 'auditoria' && method === 'GET') {
    exigirPapel(usuario, ['ADMIN']);
    return listarAuditoria(query);
  }

  throw erro(404, 'Registro não encontrado.');
}

// Reexportado para os testes conferirem a próxima parcela gerada.
export { addMonthsIso };
