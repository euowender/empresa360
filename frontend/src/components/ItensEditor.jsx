import { formatMoeda } from '../utils/format.js';
import { Field } from './ui.jsx';

/**
 * Calcula subtotal/desconto/total de uma lista de itens.
 * itens: [{ quantidade, precoUnitario }] — descontoPercentual: 0–100.
 */
export function calcularTotais(itens, descontoPercentual = 0) {
  const subtotal = (itens || []).reduce(
    (acc, i) => acc + (Number(i.quantidade) || 0) * (Number(i.precoUnitario) || 0),
    0,
  );
  const pct = Math.min(Math.max(Number(descontoPercentual) || 0, 0), 100);
  const descontoValor = (subtotal * pct) / 100;
  return { subtotal, descontoValor, total: subtotal - descontoValor };
}

/**
 * Editor de itens dinâmicos (pedido de venda ou compra).
 * modo 'venda': preço vem do produto (precoVenda) e é somente leitura.
 * modo 'compra': custo unitário editável por item.
 */
export function ItensEditor({ itens, produtos, onChange, modo = 'venda' }) {
  const atualizar = (idx, campo, valor) => {
    const novos = itens.map((item, i) => {
      if (i !== idx) return item;
      const atualizado = { ...item, [campo]: valor };
      if (campo === 'produtoId') {
        const produto = produtos.find((p) => String(p.id) === String(valor));
        if (produto) {
          atualizado.precoUnitario = modo === 'venda' ? produto.precoVenda : produto.custoMedio ?? '';
          atualizado.produtoNome = produto.nome;
        }
      }
      return atualizado;
    });
    onChange(novos);
  };

  const adicionar = () => onChange([...itens, { produtoId: '', quantidade: 1, precoUnitario: '' }]);
  const remover = (idx) => onChange(itens.filter((_, i) => i !== idx));

  return (
    <div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Produto</th>
              <th className="num">Quantidade</th>
              <th className="num">{modo === 'venda' ? 'Preço unitário' : 'Custo unitário'}</th>
              <th className="num">Subtotal</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {itens.map((item, idx) => {
              const subtotal = (Number(item.quantidade) || 0) * (Number(item.precoUnitario) || 0);
              return (
                <tr key={idx}>
                  <td>
                    <select
                      aria-label={`Produto do item ${idx + 1}`}
                      value={item.produtoId}
                      onChange={(e) => atualizar(idx, 'produtoId', e.target.value)}
                    >
                      <option value="">Selecione…</option>
                      {produtos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nome} ({p.sku}) — estoque: {p.estoqueAtual}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="num">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      aria-label={`Quantidade do item ${idx + 1}`}
                      value={item.quantidade}
                      onChange={(e) => atualizar(idx, 'quantidade', e.target.value)}
                      style={{ maxWidth: 100 }}
                    />
                  </td>
                  <td className="num">
                    {modo === 'venda' ? (
                      <span aria-label={`Preço do item ${idx + 1}`}>{item.precoUnitario !== '' ? formatMoeda(item.precoUnitario) : '—'}</span>
                    ) : (
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        aria-label={`Custo do item ${idx + 1}`}
                        value={item.precoUnitario}
                        onChange={(e) => atualizar(idx, 'precoUnitario', e.target.value)}
                        style={{ maxWidth: 130 }}
                      />
                    )}
                  </td>
                  <td className="num">{formatMoeda(subtotal)}</td>
                  <td>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => remover(idx)} disabled={itens.length === 1}>
                      Remover
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <button type="button" className="btn btn-ghost btn-sm" onClick={adicionar} style={{ marginTop: 8 }}>
        + Adicionar produto
      </button>
    </div>
  );
}

/** Valida os itens antes do envio. Retorna mensagem de erro ou null. */
export function validarItens(itens, modo = 'venda') {
  if (!itens.length) return 'Adicione pelo menos um item.';
  for (let i = 0; i < itens.length; i += 1) {
    const item = itens[i];
    if (!item.produtoId) return `Selecione o produto do item ${i + 1}.`;
    if (!item.quantidade || Number(item.quantidade) <= 0) return `A quantidade do item ${i + 1} deve ser maior que zero.`;
    if (modo === 'compra' && (item.precoUnitario === '' || Number(item.precoUnitario) < 0)) {
      return `Informe o custo unitário do item ${i + 1}.`;
    }
  }
  const ids = itens.map((i) => String(i.produtoId));
  if (new Set(ids).size !== ids.length) return 'Há produtos repetidos. Junte as quantidades em um único item.';
  return null;
}

export function TotaisBox({ itens, descontoPercentual = 0 }) {
  const { subtotal, descontoValor, total } = calcularTotais(itens, descontoPercentual);
  return (
    <div className="totals" aria-live="polite">
      <span>
        Subtotal: <strong>{formatMoeda(subtotal)}</strong>
      </span>
      {Number(descontoPercentual) > 0 && (
        <span>
          Desconto ({descontoPercentual}%): <strong>− {formatMoeda(descontoValor)}</strong>
        </span>
      )}
      <span className="grand">Total: {formatMoeda(total)}</span>
    </div>
  );
}

export { Field };
