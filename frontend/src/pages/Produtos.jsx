import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, qs } from '../api/client.js';
import { useApi, pageContent, pageMeta } from '../hooks/useApi.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { formatDataHora, formatMoeda } from '../utils/format.js';
import { maskMoedaInput, moedaParaInput, parseMoedaInput } from '../utils/masks.js';
import { csvFilename, exportCsv, fetchAllPages } from '../utils/csv.js';
import { sortParam, toggleSort } from '../utils/table.js';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts.js';
import { useToast } from '../components/Toast.jsx';
import { canWriteProdutos } from '../utils/roles.js';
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

const FORM_VAZIO = { sku: '', nome: '', descricao: '', precoVenda: '', estoqueMinimo: 0, unidade: 'UN' };

function ProdutoForm({ inicial, onSave, onCancel, busy, erroServidor }) {
  const [form, setForm] = useState(() => ({ ...FORM_VAZIO, ...inicial, precoVenda: moedaParaInput(inicial?.precoVenda) }));
  const [erros, setErros] = useState({});
  const set = (c, v) => setForm((f) => ({ ...f, [c]: v }));

  const submit = (e) => {
    e.preventDefault();
    const v = {};
    if (!form.sku?.trim()) v.sku = 'Informe o SKU.';
    if (!form.nome?.trim()) v.nome = 'Informe o nome do produto.';
    if (form.precoVenda === '' || Number.isNaN(parseMoedaInput(form.precoVenda)) || parseMoedaInput(form.precoVenda) < 0) v.precoVenda = 'Informe um preço válido (≥ 0).';
    if (Number(form.estoqueMinimo) < 0) v.estoqueMinimo = 'O estoque mínimo não pode ser negativo.';
    setErros(v);
    if (Object.keys(v).length) return;
    onSave({
      sku: form.sku.trim(),
      nome: form.nome.trim(),
      descricao: form.descricao || '',
      precoVenda: parseMoedaInput(form.precoVenda),
      estoqueMinimo: Number(form.estoqueMinimo) || 0,
      unidade: form.unidade || 'UN',
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <ErrorAlert error={erroServidor} />
      <div className="form-grid">
        <Field label="SKU *" error={erros.sku}>
          <input value={form.sku} onChange={(e) => set('sku', e.target.value)} placeholder="Ex.: PROD-001" />
        </Field>
        <Field label="Nome *" error={erros.nome}>
          <input value={form.nome} onChange={(e) => set('nome', e.target.value)} />
        </Field>
        <Field label="Preço de venda (R$) *" error={erros.precoVenda}>
          <input value={form.precoVenda} onChange={(e) => set('precoVenda', maskMoedaInput(e.target.value))} placeholder="0,00" inputMode="numeric" aria-label="Preço de venda em reais" />
        </Field>
        <Field label="Estoque mínimo" error={erros.estoqueMinimo}>
          <input type="number" min="0" step="1" value={form.estoqueMinimo} onChange={(e) => set('estoqueMinimo', e.target.value)} />
        </Field>
        <Field label="Unidade">
          <input value={form.unidade} onChange={(e) => set('unidade', e.target.value)} placeholder="UN, KG, CX…" />
        </Field>
        <Field label="Descrição">
          <input value={form.descricao || ''} onChange={(e) => set('descricao', e.target.value)} />
        </Field>
      </div>
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Salvando…' : 'Salvar produto'}
        </button>
      </div>
    </form>
  );
}

export function MovimentacaoForm({ produto, onDone, onCancel }) {
  const [tipo, setTipo] = useState('ENTRADA');
  const [quantidade, setQuantidade] = useState('');
  const [custoUnitario, setCustoUnitario] = useState('');
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState(null);
  const [erros, setErros] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const v = {};
    if (!quantidade || Number(quantidade) <= 0) v.quantidade = 'Informe uma quantidade maior que zero.';
    if (tipo === 'ENTRADA' && (custoUnitario === '' || Number.isNaN(parseMoedaInput(custoUnitario)) || parseMoedaInput(custoUnitario) < 0)) v.custoUnitario = 'O custo unitário é obrigatório na entrada.';
    setErros(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    setErro(null);
    try {
      await api.post(`/produtos/${produto.id}/movimentacoes`, {
        tipo,
        quantidade: Number(quantidade),
        custoUnitario: tipo === 'ENTRADA' ? parseMoedaInput(custoUnitario) : undefined,
        motivo,
      });
      onDone();
    } catch (err) {
      setErro(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <ErrorAlert error={erro} />
      <p>
        Produto: <strong>{produto.nome}</strong> · Estoque atual: <strong>{produto.estoqueAtual}</strong> {produto.unidade}
      </p>
      <div className="form-grid">
        <Field label="Tipo">
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="ENTRADA">Entrada (com custo)</option>
            <option value="SAIDA">Saída</option>
            <option value="AJUSTE">Ajuste de inventário</option>
          </select>
        </Field>
        <Field label="Quantidade *" error={erros.quantidade} hint={tipo === 'AJUSTE' ? 'No ajuste, informe a quantidade final contada.' : undefined}>
          <input type="number" min="0" step="any" value={quantidade} onChange={(e) => setQuantidade(e.target.value)} />
        </Field>
        {tipo === 'ENTRADA' && (
          <Field label="Custo unitário (R$) *" error={erros.custoUnitario} hint="Recalcula o custo médio ponderado.">
            <input value={custoUnitario} onChange={(e) => setCustoUnitario(maskMoedaInput(e.target.value))} placeholder="0,00" inputMode="numeric" aria-label="Custo unitário em reais" />
          </Field>
        )}
        <Field label="Motivo">
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: compra, avaria, contagem" />
        </Field>
      </div>
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Registrando…' : 'Registrar movimentação'}
        </button>
      </div>
    </form>
  );
}

export function Produtos() {
  const { papel } = useAuth();
  const [searchParams] = useSearchParams();
  const { toastSucesso, toastErro } = useToast();
  const [busca, setBusca] = useState('');
  const buscaAplicada = useDebouncedValue(busca.trim(), 350);
  const [sort, setSort] = useState({ chave: 'nome', dir: 'asc' });
  const [exportando, setExportando] = useState(false);
  const [abaixoMinimo, setAbaixoMinimo] = useState(searchParams.get('abaixoMinimo') === '1');
  const [page, setPage] = useState(0);
  const [editando, setEditando] = useState(null);
  const [excluindo, setExcluindo] = useState(null);
  const [movimentando, setMovimentando] = useState(null);
  const [busy, setBusy] = useState(false);
  const [erroAcao, setErroAcao] = useState(null);
  const [sucesso, setSucesso] = useState(null);

  const { data, loading, error, reload } = useApi(
    `/produtos${qs({ busca: buscaAplicada, abaixoMinimo: abaixoMinimo || undefined, page, size: 10, sort: sortParam(sort, 'nome,asc') })}`,
  );
  const lista = pageContent(data);
  const meta = pageMeta(data);
  const podeEscrever = canWriteProdutos(papel);

  useKeyboardShortcuts({
    onNew: podeEscrever && !editando ? () => { setEditando({}); setSucesso(null); } : undefined,
  });

  const aoOrdenar = (chave) => {
    setSort((atual) => toggleSort(atual, chave));
    setPage(0);
  };

  const exportar = async () => {
    setExportando(true);
    try {
      const todos = await fetchAllPages(
        (pg, size) => `/produtos${qs({ busca: buscaAplicada, abaixoMinimo: abaixoMinimo || undefined, page: pg, size, sort: sortParam(sort, 'nome,asc') })}`,
        (path) => api.get(path),
      );
      const n = exportCsv(csvFilename('produtos'), [
        { header: 'SKU', value: 'sku' },
        { header: 'Produto', value: 'nome' },
        { header: 'Preço de venda', value: (pr) => formatMoeda(pr.precoVenda) },
        { header: 'Custo médio', value: (pr) => formatMoeda(pr.custoMedio) },
        { header: 'Estoque atual', value: 'estoqueAtual' },
        { header: 'Estoque mínimo', value: 'estoqueMinimo' },
        { header: 'Unidade', value: 'unidade' },
        { header: 'Situação', value: (pr) => (pr.ativo === false ? 'Inativo' : 'Ativo') },
      ], todos);
      toastSucesso(`${n} produto(s) exportado(s) para CSV.`);
    } catch (e) {
      toastErro(e.message || 'Não foi possível exportar o CSV.');
    } finally {
      setExportando(false);
    }
  };

  const salvar = async (payload) => {
    setBusy(true);
    setErroAcao(null);
    try {
      if (editando?.id) await api.put(`/produtos/${editando.id}`, payload);
      else await api.post('/produtos', payload);
      setEditando(null);
      setSucesso('Produto salvo com sucesso.');
      toastSucesso('Produto salvo com sucesso.');
      reload();
    } catch (e) {
      setErroAcao(e);
    } finally {
      setBusy(false);
    }
  };

  const excluir = async () => {
    setBusy(true);
    try {
      await api.delete(`/produtos/${excluindo.id}`);
      setExcluindo(null);
      setSucesso('Produto inativado.');
      toastSucesso('Produto inativado.');
      reload();
    } catch (e) {
      setErroAcao(e);
      setExcluindo(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Produtos / Estoque"
        subtitle="Catálogo, saldos e movimentações de estoque."
        actions={
          !editando ? (
            <>
              <ExportCsvButton onExport={exportar} busy={exportando} />
              {podeEscrever && (
                <button type="button" className="btn btn-primary" onClick={() => { setEditando({}); setSucesso(null); }}>
                  + Novo produto
                </button>
              )}
            </>
          ) : null
        }
      />
      <SuccessAlert message={sucesso} />
      {!editando && <ErrorAlert error={erroAcao} />}

      {editando ? (
        <div className="card">
          <h2>{editando.id ? 'Editar produto' : 'Novo produto'}</h2>
          <ProdutoForm inicial={editando} onSave={salvar} onCancel={() => setEditando(null)} busy={busy} erroServidor={erroAcao} />
        </div>
      ) : (
        <div className="card">
          <div className="toolbar">
            <Field label="Buscar por nome ou SKU">
              <input
                data-search-input
                value={busca}
                onChange={(e) => { setBusca(e.target.value); setPage(0); }}
                placeholder="Digite para buscar… (atalho: /)"
                aria-label="Buscar produtos por nome ou SKU"
              />
            </Field>
            <Field label="Somente abaixo do mínimo">
              <input
                type="checkbox"
                checked={abaixoMinimo}
                onChange={(e) => {
                  setAbaixoMinimo(e.target.checked);
                  setPage(0);
                }}
                aria-label="Somente produtos abaixo do estoque mínimo"
              />
            </Field>
          </div>
          <p className="shortcut-hint">Atalhos: <kbd>/</kbd> busca · <kbd>n</kbd> novo produto</p>

          <ErrorAlert error={error} onRetry={reload} />
          {loading ? (
            <SkeletonRows />
          ) : lista.length === 0 ? (
            <EmptyState message="Nenhum produto encontrado." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <SortableTh label="SKU" chave="sku" sort={sort} onSort={aoOrdenar} />
                    <SortableTh label="Produto" chave="nome" sort={sort} onSort={aoOrdenar} />
                    <SortableTh label="Preço de venda" chave="precoVenda" sort={sort} onSort={aoOrdenar} className="num" />
                    <th className="num">Custo médio</th>
                    <SortableTh label="Estoque" chave="estoqueAtual" sort={sort} onSort={aoOrdenar} className="num" />
                    <th className="num">Mínimo</th>
                    <th>Situação</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {lista.map((p) => {
                    const alerta = Number(p.estoqueAtual) <= Number(p.estoqueMinimo);
                    return (
                      <tr key={p.id} className={alerta ? 'row-alert' : ''}>
                        <td>{p.sku}</td>
                        <td>{p.nome}</td>
                        <td className="num">{formatMoeda(p.precoVenda)}</td>
                        <td className="num">{formatMoeda(p.custoMedio)}</td>
                        <td className="num">
                          {p.estoqueAtual} {p.unidade}
                          {alerta && (
                            <>
                              {' '}
                              <span className="badge badge-danger" title="Estoque no mínimo ou abaixo dele">
                                ⚠ mínimo
                              </span>
                            </>
                          )}
                        </td>
                        <td className="num">{p.estoqueMinimo}</td>
                        <td>{p.ativo === false ? <span className="badge badge-danger">Inativo</span> : <span className="badge badge-success">Ativo</span>}</td>
                        <td>
                          <div className="row-actions">
                            <Link className="btn btn-ghost btn-sm" to={`/produtos/${p.id}/movimentacoes`}>
                              Histórico
                            </Link>
                            {podeEscrever && (
                              <>
                                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMovimentando(p)}>
                                  Movimentar
                                </button>
                                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setEditando(p); setErroAcao(null); }}>
                                  Editar
                                </button>
                                {p.ativo !== false && (
                                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setExcluindo(p)}>
                                    Inativar
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Pagination page={page} totalPages={meta.totalPages} totalElements={meta.totalElements} onChange={setPage} />
        </div>
      )}

      {movimentando && (
        <Modal title="Movimentação de estoque" onClose={() => setMovimentando(null)}>
          <MovimentacaoForm
            produto={movimentando}
            onCancel={() => setMovimentando(null)}
            onDone={() => {
              setMovimentando(null);
              setSucesso('Movimentação registrada.');
              reload();
            }}
          />
        </Modal>
      )}

      {excluindo && (
        <ConfirmDialog
          title="Inativar produto"
          message={`Tem certeza? "${excluindo.nome}" será inativado.`}
          confirmLabel="Inativar"
          busy={busy}
          onConfirm={excluir}
          onCancel={() => setExcluindo(null)}
        />
      )}
    </>
  );
}

export function ProdutoMovimentacoes() {
  const { papel } = useAuth();
  const { id } = useParams();
  const [page, setPage] = useState(0);
  const [movimentando, setMovimentando] = useState(false);
  const [sucesso, setSucesso] = useState(null);

  const produto = useApi(`/produtos/${id}`);
  const movs = useApi(`/produtos/${id}/movimentacoes${qs({ page, size: 10 })}`);
  const lista = pageContent(movs.data);
  const meta = pageMeta(movs.data);
  const podeEscrever = canWriteProdutos(papel);
  const p = produto.data;

  return (
    <>
      <PageHeader
        title={p ? `Estoque — ${p.nome}` : 'Movimentações de estoque'}
        subtitle={p ? `SKU ${p.sku} · Saldo atual: ${p.estoqueAtual} ${p.unidade} · Custo médio: ${formatMoeda(p.custoMedio)}` : ''}
        actions={
          <>
            <Link className="btn btn-ghost" to="/produtos">
              ← Voltar
            </Link>
            {podeEscrever && p && (
              <button type="button" className="btn btn-primary" onClick={() => setMovimentando(true)}>
                + Nova movimentação
              </button>
            )}
          </>
        }
      />
      <SuccessAlert message={sucesso} />
      <div className="card">
        <ErrorAlert error={produto.error || movs.error} onRetry={movs.reload} />
        {movs.loading ? (
          <SkeletonRows />
        ) : lista.length === 0 ? (
          <EmptyState message="Nenhuma movimentação registrada para este produto." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Tipo</th>
                  <th className="num">Quantidade</th>
                  <th className="num">Custo unitário</th>
                  <th>Motivo</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((m) => (
                  <tr key={m.id}>
                    <td>{formatDataHora(m.criadoEm || m.em)}</td>
                    <td>
                      <StatusBadge status={m.tipo} />
                    </td>
                    <td className="num">{m.quantidade}</td>
                    <td className="num">{m.custoUnitario != null ? formatMoeda(m.custoUnitario) : '—'}</td>
                    <td>{m.motivo || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} totalPages={meta.totalPages} totalElements={meta.totalElements} onChange={setPage} />
      </div>

      {movimentando && p && (
        <Modal title="Movimentação de estoque" onClose={() => setMovimentando(false)}>
          <MovimentacaoForm
            produto={p}
            onCancel={() => setMovimentando(false)}
            onDone={() => {
              setMovimentando(false);
              setSucesso('Movimentação registrada.');
              produto.reload();
              movs.reload();
            }}
          />
        </Modal>
      )}
    </>
  );
}
