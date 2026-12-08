import { describe, expect, it } from 'vitest';
import {
  canUseFinanceiro,
  canWriteClientes,
  canWriteCompras,
  canWriteFornecedores,
  canWritePedidos,
  canWriteProdutos,
  maxDescontoPercentual,
  menuForRole,
} from '../utils/roles.js';
import { acoesDoPedido } from '../pages/Pedidos.jsx';
import { acoesDaCompra } from '../pages/Compras.jsx';

describe('menu por papel', () => {
  it('ADMIN vê Usuários, Auditoria e Financeiro', () => {
    const labels = menuForRole('ADMIN').map((i) => i.label);
    expect(labels).toContain('Usuários');
    expect(labels).toContain('Auditoria');
    expect(labels).toContain('Financeiro');
  });
  it('VENDEDOR não vê Usuários, Auditoria nem Financeiro', () => {
    const labels = menuForRole('VENDEDOR').map((i) => i.label);
    expect(labels).not.toContain('Usuários');
    expect(labels).not.toContain('Auditoria');
    expect(labels).not.toContain('Financeiro');
    expect(labels).toContain('Pedidos');
  });
  it('FINANCEIRO vê Financeiro mas não Usuários', () => {
    const labels = menuForRole('FINANCEIRO').map((i) => i.label);
    expect(labels).toContain('Financeiro');
    expect(labels).not.toContain('Usuários');
  });
  it('papel desconhecido/nulo não vê itens', () => {
    expect(menuForRole(null)).toEqual([]);
    expect(menuForRole('XPTO')).toEqual([]);
  });
});

describe('permissões de escrita (contrato)', () => {
  it('clientes: ADMIN e VENDEDOR', () => {
    expect(canWriteClientes('ADMIN')).toBe(true);
    expect(canWriteClientes('VENDEDOR')).toBe(true);
    expect(canWriteClientes('ESTOQUE')).toBe(false);
    expect(canWriteClientes('FINANCEIRO')).toBe(false);
  });
  it('fornecedores/produtos/compras: ADMIN e ESTOQUE', () => {
    expect(canWriteFornecedores('ESTOQUE')).toBe(true);
    expect(canWriteProdutos('ESTOQUE')).toBe(true);
    expect(canWriteCompras('ESTOQUE')).toBe(true);
    expect(canWriteProdutos('VENDEDOR')).toBe(false);
  });
  it('pedidos: ADMIN e VENDEDOR; financeiro: ADMIN e FINANCEIRO', () => {
    expect(canWritePedidos('VENDEDOR')).toBe(true);
    expect(canWritePedidos('FINANCEIRO')).toBe(false);
    expect(canUseFinanceiro('FINANCEIRO')).toBe(true);
    expect(canUseFinanceiro('VENDEDOR')).toBe(false);
  });
});

describe('desconto máximo por papel', () => {
  it('ADMIN 30%, VENDEDOR 10%, demais 0%', () => {
    expect(maxDescontoPercentual('ADMIN')).toBe(30);
    expect(maxDescontoPercentual('VENDEDOR')).toBe(10);
    expect(maxDescontoPercentual('ESTOQUE')).toBe(0);
  });
});

describe('fluxo de ações por status', () => {
  it('pedido: RASCUNHO confirma/cancela, CONFIRMADO fatura, FATURADO entrega', () => {
    expect(acoesDoPedido('RASCUNHO')).toEqual(['confirmar', 'cancelar']);
    expect(acoesDoPedido('CONFIRMADO')).toEqual(['faturar', 'cancelar']);
    expect(acoesDoPedido('FATURADO')).toEqual(['entregar', 'cancelar']);
    expect(acoesDoPedido('ENTREGUE')).toEqual([]);
    expect(acoesDoPedido('CANCELADO')).toEqual([]);
  });
  it('compra: RASCUNHO envia, ENVIADA recebe', () => {
    expect(acoesDaCompra('RASCUNHO')).toEqual(['enviar', 'cancelar']);
    expect(acoesDaCompra('ENVIADA')).toEqual(['receber', 'cancelar']);
    expect(acoesDaCompra('RECEBIDA')).toEqual([]);
    expect(acoesDaCompra('CANCELADA')).toEqual([]);
  });
});
