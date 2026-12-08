import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, qs } from '../api/client.js';
import { useApi, pageContent, pageMeta } from '../hooks/useApi.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { formatData, formatDataHora, formatMoeda, hojeISO } from '../utils/format.js';
import { canWritePedidos, maxDescontoPercentual } from '../utils/roles.js';
import { csvFilename, exportCsv, fetchAllPages } from '../utils/csv.js';
import { filterRows, sortParam, toggleSort } from '../utils/table.js';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts.js';
import { useToast } from '../components/Toast.jsx';
import { ItensEditor, TotaisBox, validarItens } from '../components/ItensEditor.jsx';
import {
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  ExportCsvButton,
  Field,
  Modal,
  PageHeader,
  Pagination,
  SkeletonRows,
  SortableTh,
  StatusBadge,
  SuccessAlert,
} from '../components/ui.jsx';

const STATUS_PEDIDO = ['RASCUNHO', 'CONFIRMADO', 'FATURADO', 'ENTREGUE', 'CANCELADO'];

export function Pedidos() {
  const { papel } = useAuth();
  const navigate = useNavigate();
  const { toastSucesso, toastErro } = useToast();
  const [status, setStatus] = useState('');
  const [busca, setBusca] = useState('');
  const buscaDebounced = useDebouncedValue(busca, 300);
  const [sort, setSort] = useState({ chave: 'criadoEm', dir: 'desc' });
  const [page, setPage] = useState(0);
  const [exportando, setExportando] = useState(false);
  const { data, loading, error, reload } = useApi(`/pedidos${qs({ status, page, size: 10, sort: sortParam(sort, 'criadoEm,desc') })}`);
  const listaBruta = pageContent(data);
  const meta = pageMeta(data);
  // A API de pedidos não tem busca textual: filtra a página atual por cliente/número.
  const lista = useMemo(
    () => filterRows(listaBruta, buscaDebounced, [(p) => p.cliente?.nome, (p) => p.numero ?? p.id, 'status']),
    [listaBruta, buscaDebounced],
  );

  useKeyboardShortcuts({ onNew: canWritePedidos(papel) ? () => navigate('/pedidos/novo') : undefined });

  const aoOrdenar = (chave) => {
    setSort((atual) => toggleSort(atual, chave));
    setPage(0);
  };

  const exportar = async () => {
    setExportando(true);
    try {
      const todos = await fetchAllPages(
        (pg, size) => `/pedidos${qs({ status, page: pg, size, sort: sortParam(sort, 'criadoEm,desc') })}`,
        (path) => api.get(path),
      );
      const filtrados = filterRows(todos, buscaDebounced, [(p) => p.cliente?.nome, (p) => p.numero ?? p.id, 'status']);
      const n = exportCsv(csvFilename('pedidos'), [
        { header: 'Número', value: (p) => p.numero ?? p.id },
        { header: 'Cliente', value: (p) => p.cliente?.nome || '' },
        { header: 'Data', value: (p) => formatData(p.criadoEm) },
        { header: 'Status', value: 'status' },
        { header: 'Subtotal', value: (p) => formatMoeda(p.subtotal) },
        { header: 'Desconto %', value: 'descontoPercentual' },
        { header: 'Total', value: (p) => formatMoeda(p.total) },
      ], filtrados);
      toastSucesso(`${n} pedido(s) exportado(s) para CSV.`);
    } catch (e) {
      toastErro(e.message || 'Não foi possível exportar o CSV.');
    } finally {
      setExportando(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Pedidos de venda"
        subtitle="Acompanhe e gerencie os pedidos dos clientes."
        actions={
          <>
            <ExportCsvButton onExport={exportar} busy={exportando} />
            {canWritePedidos(papel) && (
              <Link className="btn btn-primary" to="/pedidos/novo">
                + Novo pedido
              </Link>
            )}
          </>
        }
      />
      <div className="card">
        <div className="toolbar">
          <Field label="Buscar nesta página (cliente ou número)">
            <input
              data-search-input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Digite para filtrar… (atalho: /)"
              aria-label="Buscar pedidos por cliente ou número"
            />
          </Field>
          <Field label="Filtrar por status">
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(0);
              }}
            >
              <option value="">Todos</option>
              {STATUS_PEDIDO.map((s) => (
                <option key={s} value={s}>
                  {s.charAt(0) + s.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <p className="shortcut-hint">Atalhos: <kbd>/</kbd> busca · <kbd>n</kbd> novo pedido</p>
        <ErrorAlert error={error} onRetry={reload} />
        {loading ? (
          <SkeletonRows />
        ) : lista.length === 0 ? (
          <EmptyState message="Nenhum pedido encontrado para este filtro." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <SortableTh label="Número" chave="id" sort={sort} onSort={aoOrdenar} />
                  <th>Cliente</th>
                  <SortableTh label="Data" chave="criadoEm" sort={sort} onSort={aoOrdenar} />
                  <th>Status</th>
                  <SortableTh label="Total" chave="total" sort={sort} onSort={aoOrdenar} className="num" />
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((p) => (
                  <tr key={p.id}>
                    <td>{p.numero ?? p.id}</td>
                    <td>{p.cliente?.nome || '—'}</td>
                    <td>{formatData(p.criadoEm)}</td>
                    <td>
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="num">{formatMoeda(p.total)}</td>
                    <td>
                      <Link className="btn btn-ghost btn-sm" to={`/pedidos/${p.id}`}>
                        Detalhes
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} totalPages={meta.totalPages} totalElements={meta.totalElements} onChange={setPage} />
      </div>
    </>
  );
}

export function PedidoNovo() {
  const { papel } = useAuth();
  const navigate = useNavigate();
  const clientes = useApi('/clientes?page=0&size=100&sort=nome,asc');
  const produtos = useApi('/produtos?page=0&size=100&sort=nome,asc');

  const [clienteId, setClienteId] = useState('');
  const [itens, setItens] = useState([{ produtoId: '', quantidade: 1, precoUnitario: '' }]);
  const [desconto, setDesconto] = useState(0);
  const [observacao, setObservacao] = useState('');
  const [erro, setErro] = useState(null);
  const [erros, setErros] = useState({});
  const [busy, setBusy] = useState(false);

  const listaClientes = pageContent(clientes.data);
  const listaProdutos = pageContent(produtos.data);
  const maxDesconto = maxDescontoPercentual(papel);

  const submit = async (e) => {
    e.preventDefault();
    const v = {};
    if (!clienteId) v.clienteId = 'Selecione o cliente.';
    const erroItens = validarItens(itens, 'venda');
    if (erroItens) v.itens = erroItens;
    if (Number(desconto) < 0 || Number(desconto) > maxDesconto) {
      v.desconto = `Seu perfil permite desconto de até ${maxDesconto}%.`;
    }
    setErros(v);
    if (Object.keys(v).length) return;

    setBusy(true);
    setErro(null);
    try {
      const pedido = await api.post('/pedidos', {
        clienteId: Number(clienteId),
        itens: itens.map((i) => ({ produtoId: Number(i.produtoId), quantidade: Number(i.quantidade) })),
        descontoPercentual: Number(desconto) || 0,
        observacao,
      });
      navigate(`/pedidos/${pedido.id}`);
    } catch (err) {
      setErro(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Novo pedido"
        subtitle="O pedido nasce como rascunho; confirme depois para baixar o estoque."
        actions={
          <Link className="btn btn-ghost" to="/pedidos">
            ← Voltar
          </Link>
        }
      />
      <div className="card">
        <ErrorAlert error={erro} />
        <ErrorAlert error={clientes.error || produtos.error} />
        <form onSubmit={submit} noValidate>
          <div className="form-grid">
            <Field label="Cliente *" error={erros.clienteId}>
              <select value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
                <option value="">Selecione o cliente…</option>
                {listaClientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={`Desconto (%) — máx. ${maxDesconto}% para o seu perfil`} error={erros.desconto}>
              <input type="number" min="0" max={maxDesconto} step="0.5" value={desconto} onChange={(e) => setDesconto(e.target.value)} />
            </Field>
            <Field label="Observação">
              <input value={observacao} onChange={(e) => setObservacao(e.target.value)} placeholder="Opcional" />
            </Field>
          </div>

          <h2 style={{ marginTop: 14 }}>Itens do pedido</h2>
          {erros.itens && (
            <div className="alert alert-error" role="alert">
              {erros.itens}
            </div>
          )}
          <ItensEditor itens={itens} produtos={listaProdutos} onChange={setItens} modo="venda" />
          <div style={{ marginTop: 12 }}>
            <TotaisBox itens={itens} descontoPercentual={desconto} />
          </div>

          <div className="form-actions">
            <Link className="btn btn-ghost" to="/pedidos">
              Cancelar
            </Link>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Criando…' : 'Criar pedido (rascunho)'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}

function FaturarForm({ onConfirm, onCancel, busy, erro }) {
  const [parcelas, setParcelas] = useState(1);
  const [primeiroVencimento, setPrimeiroVencimento] = useState(hojeISO());
  const [erros, setErros] = useState({});

  const submit = (e) => {
    e.preventDefault();
    const v = {};
    if (!parcelas || Number(parcelas) < 1) v.parcelas = 'Informe pelo menos 1 parcela.';
    if (!primeiroVencimento) v.primeiroVencimento = 'Informe o primeiro vencimento.';
    setErros(v);
    if (Object.keys(v).length) return;
    onConfirm({ parcelas: Number(parcelas), primeiroVencimento });
  };

  return (
    <form onSubmit={submit} noValidate>
      <ErrorAlert error={erro} />
      <p>Faturar gera as contas a receber do pedido.</p>
      <Field label="Número de parcelas *" error={erros.parcelas}>
        <input type="number" min="1" step="1" value={parcelas} onChange={(e) => setParcelas(e.target.value)} />
      </Field>
      <Field label="Primeiro vencimento *" error={erros.primeiroVencimento}>
        <input type="date" value={primeiroVencimento} onChange={(e) => setPrimeiroVencimento(e.target.value)} />
      </Field>
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
          Voltar
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Faturando…' : 'Faturar pedido'}
        </button>
      </div>
    </form>
  );
}

/** Ações disponíveis por status do pedido (fluxo do contrato). */
export function acoesDoPedido(status) {
  switch (status) {
    case 'RASCUNHO':
      return ['confirmar', 'cancelar'];
    case 'CONFIRMADO':
      return ['faturar', 'cancelar'];
    case 'FATURADO':
      return ['entregar', 'cancelar'];
    default:
      return [];
  }
}

export function PedidoDetalhe() {
  const { id } = useParams();
  const { papel } = useAuth();
  const { data: pedido, loading, error, reload } = useApi(`/pedidos/${id}`);
  const [acao, setAcao] = useState(null); // confirmar | faturar | entregar | cancelar
  const [busy, setBusy] = useState(false);
  const [erroAcao, setErroAcao] = useState(null);
  const [sucesso, setSucesso] = useState(null);

  const executar = async (nome, body) => {
    setBusy(true);
    setErroAcao(null);
    try {
      await api.post(`/pedidos/${id}/${nome}`, body);
      setAcao(null);
      setSucesso(
        {
          confirmar: 'Pedido confirmado e estoque baixado.',
          faturar: 'Pedido faturado: contas a receber geradas.',
          entregar: 'Pedido marcado como entregue.',
          cancelar: 'Pedido cancelado.',
        }[nome],
      );
      reload();
    } catch (e) {
      setErroAcao(e);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <SkeletonRows rows={6} />;
  if (error) return <ErrorAlert error={error} onRetry={reload} />;
  if (!pedido) return null;

  const acoes = canWritePedidos(papel) ? acoesDoPedido(pedido.status) : [];

  return (
    <>
      <PageHeader
        title={`Pedido ${pedido.numero ?? pedido.id}`}
        subtitle={`Cliente: ${pedido.cliente?.nome || '—'} · Criado em ${formatDataHora(pedido.criadoEm)}`}
        actions={
          <Link className="btn btn-ghost" to="/pedidos">
            ← Voltar
          </Link>
        }
      />
      <SuccessAlert message={sucesso} />
      {acao !== 'faturar' && <ErrorAlert error={erroAcao} />}

      <div className="card">
        <dl className="detail-grid">
          <div>
            <dt>Status</dt>
            <dd>
              <StatusBadge status={pedido.status} />
            </dd>
          </div>
          <div>
            <dt>Subtotal</dt>
            <dd>{formatMoeda(pedido.subtotal)}</dd>
          </div>
          <div>
            <dt>Desconto</dt>
            <dd>
              {pedido.descontoPercentual ? `${pedido.descontoPercentual}% (${formatMoeda(pedido.descontoValor)})` : '—'}
            </dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>{formatMoeda(pedido.total)}</dd>
          </div>
        </dl>
        {pedido.observacao && <p>Observação: {pedido.observacao}</p>}

        {acoes.length > 0 && (
          <div className="page-actions" style={{ marginBottom: 16 }}>
            {acoes.includes('confirmar') && (
              <button type="button" className="btn btn-primary" onClick={() => setAcao('confirmar')}>
                Confirmar (baixar estoque)
              </button>
            )}
            {acoes.includes('faturar') && (
              <button type="button" className="btn btn-primary" onClick={() => setAcao('faturar')}>
                Faturar
              </button>
            )}
            {acoes.includes('entregar') && (
              <button type="button" className="btn btn-success" onClick={() => setAcao('entregar')}>
                Marcar como entregue
              </button>
            )}
            {acoes.includes('cancelar') && (
              <button type="button" className="btn btn-danger" onClick={() => setAcao('cancelar')}>
                Cancelar pedido
              </button>
            )}
          </div>
        )}

        <h2>Itens</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Produto</th>
                <th className="num">Quantidade</th>
                <th className="num">Preço unitário</th>
                <th className="num">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {(pedido.itens || []).map((item, i) => (
                <tr key={i}>
                  <td>{item.produtoNome || `Produto ${item.produtoId}`}</td>
                  <td className="num">{item.quantidade}</td>
                  <td className="num">{formatMoeda(item.precoUnitario)}</td>
                  <td className="num">{formatMoeda(item.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2>Histórico de status</h2>
        {(pedido.historico || []).length === 0 ? (
          <EmptyState message="Sem movimentações de status ainda." />
        ) : (
          <ul className="timeline">
            {pedido.historico.map((h, i) => (
              <li key={i}>
                <StatusBadge status={h.statusNovo} />{' '}
                {h.statusAnterior ? (
                  <span>
                    (antes: <StatusBadge status={h.statusAnterior} />)
                  </span>
                ) : null}
                <small>
                  {formatDataHora(h.em)}
                  {h.por ? ` · por ${h.por}` : ''}
                </small>
              </li>
            ))}
          </ul>
        )}
      </div>

      {acao === 'confirmar' && (
        <ConfirmDialog
          title="Confirmar pedido"
          message="Confirmar baixa o estoque dos itens. Se algum produto não tiver saldo, o pedido não será confirmado."
          confirmLabel="Confirmar pedido"
          busy={busy}
          onConfirm={() => executar('confirmar')}
          onCancel={() => setAcao(null)}
        />
      )}
      {acao === 'entregar' && (
        <ConfirmDialog
          title="Entregar pedido"
          message="Marcar este pedido como entregue?"
          confirmLabel="Entregar"
          busy={busy}
          onConfirm={() => executar('entregar')}
          onCancel={() => setAcao(null)}
        />
      )}
      {acao === 'cancelar' && (
        <ConfirmDialog
          title="Cancelar pedido"
          message="Cancelar estorna o estoque (se já baixado) e cancela as contas a receber em aberto. Esta ação não pode ser desfeita."
          confirmLabel="Cancelar pedido"
          busy={busy}
          onConfirm={() => executar('cancelar')}
          onCancel={() => setAcao(null)}
        />
      )}
      {acao === 'faturar' && (
        <Modal title="Faturar pedido" onClose={() => setAcao(null)}>
          <FaturarForm onConfirm={(body) => executar('faturar', body)} onCancel={() => setAcao(null)} busy={busy} erro={erroAcao} />
        </Modal>
      )}
    </>
  );
}
