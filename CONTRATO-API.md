# Empresa360 — Contrato da API (fonte única para backend e frontend)

Base: `http://localhost:8080/api`. JSON. Autenticação: `Authorization: Bearer <JWT>`.
Erros: ProblemDetail RFC 7807 (`{title, status, detail, ...}`), validação com lista de campos quando aplicável.
Paginação: `?page=0&size=20&sort=campo,asc` → resposta Spring Page (`content`, `totalElements`, `totalPages`, `number`, `size`).
Dinheiro: números JSON (BigDecimal). Datas: ISO `yyyy-MM-dd`; timestamps ISO-8601.

## Auth
- `POST /api/auth/login` body `{email, senha}` → `{token, tipo:"Bearer", usuario:{id,nome,email,papel}}`. 401 se inválido.
- `GET /api/auth/eu` → usuário atual `{id,nome,email,papel}`.
- Papéis: `ADMIN`, `FINANCEIRO`, `VENDEDOR`, `ESTOQUE`.

## Usuários (ADMIN)
- `GET /api/usuarios` (paginado), `POST /api/usuarios` `{nome,email,senha,papel}`, `PUT /api/usuarios/{id}`, `PATCH /api/usuarios/{id}/ativo` `{ativo}`.

## Clientes e fornecedores
- Clientes: `GET /api/clientes?busca=&page=&size=`, `GET /api/clientes/{id}`, `POST /api/clientes`, `PUT /api/clientes/{id}`, `DELETE /api/clientes/{id}` (soft delete: inativa).
- Fornecedores: idem em `/api/fornecedores`.
- Campos pessoa: `{id, nome, documento (CPF/CNPJ só dígitos), tipoPessoa: FISICA|JURIDICA, email, telefone, endereco:{logradouro,numero,complemento,bairro,cidade,uf,cep}, ativo, criadoEm}`.
- Escrita: ADMIN, VENDEDOR (clientes) / ADMIN, ESTOQUE (fornecedores). Leitura: todos autenticados.

## Produtos e estoque
- `GET /api/produtos?busca=&abaixoMinimo=false`, `GET /api/produtos/{id}`, `POST/PUT/DELETE` (ADMIN, ESTOQUE).
- Produto: `{id, sku, nome, descricao, precoVenda, custoMedio, estoqueAtual, estoqueMinimo, unidade, ativo}`.
- `POST /api/produtos/{id}/movimentacoes` `{tipo: ENTRADA|SAIDA|AJUSTE, quantidade, custoUnitario (obrigatório em ENTRADA), motivo}` (ADMIN, ESTOQUE). ENTRADA recalcula custo médio ponderado. SAIDA sem saldo → 409.
- `GET /api/produtos/{id}/movimentacoes` (paginado, mais recentes primeiro).
- `GET /api/estoque/alertas` → produtos com estoqueAtual <= estoqueMinimo.

## Pedidos de venda
- `GET /api/pedidos?status=&clienteId=`, `GET /api/pedidos/{id}`, `POST /api/pedidos` `{clienteId, itens:[{produtoId, quantidade}], descontoPercentual, observacao}` (ADMIN, VENDEDOR). Desconto: VENDEDOR até 10%, ADMIN até 30% (acima → 422).
- Pedido: `{id, numero, cliente:{id,nome}, status: RASCUNHO|CONFIRMADO|FATURADO|ENTREGUE|CANCELADO, itens:[{produtoId, produtoNome, quantidade, precoUnitario, subtotal}], subtotal, descontoPercentual, descontoValor, total, criadoEm, historico:[{statusAnterior,statusNovo,em,por}]}`.
- `POST /api/pedidos/{id}/confirmar` (baixa estoque; sem saldo → 409), `/faturar` `{parcelas: n, primeiroVencimento}` (gera contas a receber), `/entregar`, `/cancelar` (estorna estoque se confirmado/faturado; cancela contas a receber em aberto). Transição inválida → 409.

## Compras
- `GET /api/compras?status=&fornecedorId=`, `GET /api/compras/{id}`, `POST /api/compras` `{fornecedorId, itens:[{produtoId, quantidade, custoUnitario}]}` (ADMIN, ESTOQUE).
- Compra: `{id, numero, fornecedor:{id,nome}, status: RASCUNHO|ENVIADA|RECEBIDA|CANCELADA, itens, total, criadoEm}`.
- `POST /api/compras/{id}/enviar`, `/receber` `{parcelas, primeiroVencimento}` (entrada de estoque com custo médio + gera contas a pagar), `/cancelar`.

## Financeiro
- `GET /api/financeiro/receber?status=ABERTA|VENCIDA|PAGA|CANCELADA&de=&ate=`, idem `/pagar`. Leitura: ADMIN, FINANCEIRO.
- Conta: `{id, descricao, valor, vencimento, status, pagoEm, formaPagamento, origemTipo: PEDIDO|COMPRA|MANUAL, origemId, parcelaNumero, totalParcelas}`.
- `POST /api/financeiro/receber/{id}/baixar` `{pagoEm, formaPagamento}`; idem pagar. (ADMIN, FINANCEIRO)
- `POST /api/financeiro/receber` e `/pagar` (lançamento manual).
- `GET /api/financeiro/fluxo-caixa?de=&ate=` → `{realizado:[{mes, entradas, saidas, saldo}], previsto:[...]}` agrupado por mês.
- `GET /api/financeiro/inadimplencia` → contas a receber vencidas e não pagas, com dias de atraso e total.

## Dashboard e relatórios
- `GET /api/dashboard/resumo` → `{vendasMes, pedidosMes, ticketMedio, contasReceberAbertas, contasPagarAbertas, produtosAbaixoMinimo, totalClientes, totalProdutos}`.
- `GET /api/relatorios/vendas-por-periodo?de=&ate=&agrupar=DIA|MES` → `[{periodo, totalVendas, quantidadePedidos}]`.
- `GET /api/relatorios/top-produtos?limite=10` → `[{produtoId, nome, quantidadeVendida, receita}]`.
- `GET /api/relatorios/top-clientes?limite=10` → `[{clienteId, nome, totalComprado, pedidos}]`.
- `GET /api/relatorios/contas-vencendo?dias=7` → contas a receber/pagar vencendo no período.

## Auditoria
- `GET /api/auditoria?entidade=&entidadeId=` (ADMIN) → registros `{entidade, entidadeId, acao, detalhe, usuario, em}`.

## Seed demo (perfil dev)
- admin@empresa360.local / admin123 (ADMIN)
- financeiro@empresa360.local / financ123 (FINANCEIRO)
- vendedor@empresa360.local / venda123 (VENDEDOR)
- estoque@empresa360.local / estoque123 (ESTOQUE)
- + clientes, fornecedores, produtos, pedidos em vários status e lançamentos financeiros para o dashboard ter dados.
