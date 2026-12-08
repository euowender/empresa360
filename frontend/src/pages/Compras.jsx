import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, qs } from '../api/client.js';
import { useApi, pageContent, pageMeta } from '../hooks/useApi.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { formatData, formatDataHora, formatMoeda, hojeISO } from '../utils/format.js';
import { canWriteCompras } from '../utils/roles.js';
import { ItensEditor, TotaisBox, validarItens } from '../components/ItensEditor.jsx';
import {
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  Field,
  Modal,
  PageHeader,
  Pagination,
  SkeletonRows,
  StatusBadge,
  SuccessAlert,
} from '../components/ui.jsx';

const STATUS_COMPRA = ['RASCUNHO', 'ENVIADA', 'RECEBIDA', 'CANCELADA'];

export function Compras() {
  const { papel } = useAuth();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const { data, loading, error, reload } = useApi(`/compras${qs({ status, page, size: 10, sort: 'criadoEm,desc' })}`);
  const lista = pageContent(data);
  const meta = pageMeta(data);

  return (
    <>
      <PageHeader
        title="Compras"
        subtitle="Pedidos de compra para fornecedores."
        actions={
          canWriteCompras(papel) ? (
            <Link className="btn btn-primary" to="/compras/nova">
              + Nova compra
            </Link>
          ) : null
        }
      />
      <div className="card">
        <div className="toolbar">
          <Field label="Filtrar por status">
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(0);
              }}
            >
              <option value="">Todos</option>
              {STATUS_COMPRA.map((s) => (
                <option key={s} value={s}>
                  {s.charAt(0) + s.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <ErrorAlert error={error} onRetry={reload} />
        {loading ? (
          <SkeletonRows />
        ) : lista.length === 0 ? (
          <EmptyState message="Nenhuma compra encontrada para este filtro." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Número</th>
                  <th>Fornecedor</th>
                  <th>Data</th>
                  <th>Status</th>
                  <th className="num">Total</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((c) => (
                  <tr key={c.id}>
                    <td>{c.numero ?? c.id}</td>
                    <td>{c.fornecedor?.nome || '—'}</td>
                    <td>{formatData(c.criadoEm)}</td>
                    <td>
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="num">{formatMoeda(c.total)}</td>
                    <td>
                      <Link className="btn btn-ghost btn-sm" to={`/compras/${c.id}`}>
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

export function CompraNova() {
  const navigate = useNavigate();
  const fornecedores = useApi('/fornecedores?page=0&size=100&sort=nome,asc');
  const produtos = useApi('/produtos?page=0&size=100&sort=nome,asc');
  const [fornecedorId, setFornecedorId] = useState('');
  const [itens, setItens] = useState([{ produtoId: '', quantidade: 1, precoUnitario: '' }]);
  const [erro, setErro] = useState(null);
  const [erros, setErros] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const v = {};
    if (!fornecedorId) v.fornecedorId = 'Selecione o fornecedor.';
    const erroItens = validarItens(itens, 'compra');
    if (erroItens) v.itens = erroItens;
    setErros(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    setErro(null);
    try {
      const compra = await api.post('/compras', {
        fornecedorId: Number(fornecedorId),
        itens: itens.map((i) => ({
          produtoId: Number(i.produtoId),
          quantidade: Number(i.quantidade),
          custoUnitario: Number(i.precoUnitario),
        })),
      });
      navigate(`/compras/${compra.id}`);
    } catch (err) {
      setErro(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Nova compra"
        subtitle="A compra nasce como rascunho; envie ao fornecedor e receba quando a mercadoria chegar."
        actions={
          <Link className="btn btn-ghost" to="/compras">
            ← Voltar
          </Link>
        }
      />
      <div className="card">
        <ErrorAlert error={erro} />
        <ErrorAlert error={fornecedores.error || produtos.error} />
        <form onSubmit={submit} noValidate>
          <Field label="Fornecedor *" error={erros.fornecedorId}>
            <select value={fornecedorId} onChange={(e) => setFornecedorId(e.target.value)}>
              <option value="">Selecione o fornecedor…</option>
              {pageContent(fornecedores.data).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome}
                </option>
              ))}
            </select>
          </Field>
          <h2 style={{ marginTop: 14 }}>Itens da compra</h2>
          {erros.itens && (
            <div className="alert alert-error" role="alert">
              {erros.itens}
            </div>
          )}
          <ItensEditor itens={itens} produtos={pageContent(produtos.data)} onChange={setItens} modo="compra" />
          <div style={{ marginTop: 12 }}>
            <TotaisBox itens={itens} />
          </div>
          <div className="form-actions">
            <Link className="btn btn-ghost" to="/compras">
              Cancelar
            </Link>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Criando…' : 'Criar compra (rascunho)'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}

function ReceberForm({ onConfirm, onCancel, busy, erro }) {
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
      <p>Receber dá entrada no estoque (com custo médio) e gera as contas a pagar.</p>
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
          {busy ? 'Recebendo…' : 'Receber compra'}
        </button>
      </div>
    </form>
  );
}

export function acoesDaCompra(status) {
  switch (status) {
    case 'RASCUNHO':
      return ['enviar', 'cancelar'];
    case 'ENVIADA':
      return ['receber', 'cancelar'];
    default:
      return [];
  }
}

export function CompraDetalhe() {
  const { id } = useParams();
  const { papel } = useAuth();
  const { data: compra, loading, error, reload } = useApi(`/compras/${id}`);
  const [acao, setAcao] = useState(null);
  const [busy, setBusy] = useState(false);
  const [erroAcao, setErroAcao] = useState(null);
  const [sucesso, setSucesso] = useState(null);

  const executar = async (nome, body) => {
    setBusy(true);
    setErroAcao(null);
    try {
      await api.post(`/compras/${id}/${nome}`, body);
      setAcao(null);
      setSucesso(
        {
          enviar: 'Compra enviada ao fornecedor.',
          receber: 'Compra recebida: estoque atualizado e contas a pagar geradas.',
          cancelar: 'Compra cancelada.',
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
  if (!compra) return null;

  const acoes = canWriteCompras(papel) ? acoesDaCompra(compra.status) : [];

  return (
    <>
      <PageHeader
        title={`Compra ${compra.numero ?? compra.id}`}
        subtitle={`Fornecedor: ${compra.fornecedor?.nome || '—'} · Criada em ${formatDataHora(compra.criadoEm)}`}
        actions={
          <Link className="btn btn-ghost" to="/compras">
            ← Voltar
          </Link>
        }
      />
      <SuccessAlert message={sucesso} />
      {acao !== 'receber' && <ErrorAlert error={erroAcao} />}

      <div className="card">
        <dl className="detail-grid">
          <div>
            <dt>Status</dt>
            <dd>
              <StatusBadge status={compra.status} />
            </dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>{formatMoeda(compra.total)}</dd>
          </div>
        </dl>

        {acoes.length > 0 && (
          <div className="page-actions" style={{ marginBottom: 16 }}>
            {acoes.includes('enviar') && (
              <button type="button" className="btn btn-primary" onClick={() => setAcao('enviar')}>
                Enviar ao fornecedor
              </button>
            )}
            {acoes.includes('receber') && (
              <button type="button" className="btn btn-success" onClick={() => setAcao('receber')}>
                Receber mercadoria
              </button>
            )}
            {acoes.includes('cancelar') && (
              <button type="button" className="btn btn-danger" onClick={() => setAcao('cancelar')}>
                Cancelar compra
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
                <th className="num">Custo unitário</th>
                <th className="num">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {(compra.itens || []).map((item, i) => (
                <tr key={i}>
                  <td>{item.produtoNome || `Produto ${item.produtoId}`}</td>
                  <td className="num">{item.quantidade}</td>
                  <td className="num">{formatMoeda(item.custoUnitario ?? item.precoUnitario)}</td>
                  <td className="num">
                    {formatMoeda(item.subtotal ?? (Number(item.quantidade) || 0) * (Number(item.custoUnitario ?? item.precoUnitario) || 0))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {acao === 'enviar' && (
        <ConfirmDialog
          title="Enviar compra"
          message="Enviar marca a compra como enviada ao fornecedor. Depois é só receber quando a mercadoria chegar."
          confirmLabel="Enviar"
          busy={busy}
          onConfirm={() => executar('enviar')}
          onCancel={() => setAcao(null)}
        />
      )}
      {acao === 'cancelar' && (
        <ConfirmDialog
          title="Cancelar compra"
          message="Tem certeza que deseja cancelar esta compra?"
          confirmLabel="Cancelar compra"
          busy={busy}
          onConfirm={() => executar('cancelar')}
          onCancel={() => setAcao(null)}
        />
      )}
      {acao === 'receber' && (
        <Modal title="Receber compra" onClose={() => setAcao(null)}>
          <ReceberForm onConfirm={(body) => executar('receber', body)} onCancel={() => setAcao(null)} busy={busy} erro={erroAcao} />
        </Modal>
      )}
    </>
  );
}
