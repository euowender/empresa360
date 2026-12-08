import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { calcularTotais, ItensEditor, TotaisBox, validarItens } from '../components/ItensEditor.jsx';

const PRODUTOS = [
  { id: 1, sku: 'A1', nome: 'Teclado', precoVenda: 100, custoMedio: 60, estoqueAtual: 10 },
  { id: 2, sku: 'B2', nome: 'Mouse', precoVenda: 50, custoMedio: 25, estoqueAtual: 5 },
];

describe('calcularTotais', () => {
  it('soma itens e aplica desconto percentual', () => {
    const t = calcularTotais(
      [
        { quantidade: 2, precoUnitario: 100 },
        { quantidade: 1, precoUnitario: 50 },
      ],
      10,
    );
    expect(t.subtotal).toBe(250);
    expect(t.descontoValor).toBe(25);
    expect(t.total).toBe(225);
  });
  it('sem itens, tudo zero; desconto limitado a 100%', () => {
    expect(calcularTotais([], 10)).toEqual({ subtotal: 0, descontoValor: 0, total: 0 });
    expect(calcularTotais([{ quantidade: 1, precoUnitario: 80 }], 150).total).toBe(0);
  });
});

describe('validarItens', () => {
  it('exige produto e quantidade positiva', () => {
    expect(validarItens([{ produtoId: '', quantidade: 1 }])).toContain('Selecione o produto');
    expect(validarItens([{ produtoId: 1, quantidade: 0 }])).toContain('maior que zero');
  });
  it('rejeita produtos repetidos', () => {
    const erro = validarItens([
      { produtoId: 1, quantidade: 1 },
      { produtoId: 1, quantidade: 2 },
    ]);
    expect(erro).toContain('repetidos');
  });
  it('na compra exige custo unitário', () => {
    expect(validarItens([{ produtoId: 1, quantidade: 1, precoUnitario: '' }], 'compra')).toContain('custo unitário');
    expect(validarItens([{ produtoId: 1, quantidade: 1, precoUnitario: 10 }], 'compra')).toBeNull();
  });
  it('aceita itens válidos de venda', () => {
    expect(validarItens([{ produtoId: 2, quantidade: 3 }], 'venda')).toBeNull();
  });
});

function EditorHarness() {
  const [itens, setItens] = useState([{ produtoId: '', quantidade: 1, precoUnitario: '' }]);
  return (
    <div>
      <ItensEditor itens={itens} produtos={PRODUTOS} onChange={setItens} modo="venda" />
      <TotaisBox itens={itens} descontoPercentual={0} />
    </div>
  );
}

describe('ItensEditor (formulário de pedido)', () => {
  it('selecionar produto preenche o preço e atualiza o total', async () => {
    const user = userEvent.setup();
    render(<EditorHarness />);
    await user.selectOptions(screen.getByLabelText('Produto do item 1'), '1');
    expect(screen.getByLabelText('Preço do item 1')).toHaveTextContent('100,00');
    expect(screen.getByText(/Total:/)).toHaveTextContent('100,00');
  });

  it('adiciona e remove itens dinamicamente', async () => {
    const user = userEvent.setup();
    render(<EditorHarness />);
    await user.click(screen.getByRole('button', { name: /Adicionar produto/ }));
    expect(screen.getByLabelText('Produto do item 2')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Produto do item 2'), '2');
    await user.clear(screen.getByLabelText('Quantidade do item 2'));
    await user.type(screen.getByLabelText('Quantidade do item 2'), '3');
    expect(screen.getByText(/Total:/)).toHaveTextContent('150,00');
    const remover = screen.getAllByRole('button', { name: 'Remover' });
    await user.click(remover[1]);
    expect(screen.queryByLabelText('Produto do item 2')).not.toBeInTheDocument();
  });
});
