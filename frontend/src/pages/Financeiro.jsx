import { useMemo, useState } from 'react';
import { api, qs } from '../api/client.js';
import { useApi, pageContent, pageMeta } from '../hooks/useApi.js';
import { formatData, formatMoeda, hojeISO } from '../utils/format.js';
import { maskMoedaInput, parseMoedaInput } from '../utils/masks.js';
import { csvFilename, exportCsv, fetchAllPages } from '../utils/csv.js';
import { sortParam, toggleSort } from '../utils/table.js';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts.js';
import { useToast } from '../components/Toast.jsx';
import { BarChart } from '../components/charts.jsx';
import { rotuloPeriodo } from './Dashboard.jsx';
import {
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

const FORMAS = ['PIX', 'BOLETO', 'CARTAO', 'TRANSFERENCIA', 'DINHEIRO', 'OUTRO'];
const STATUS_CONTA = ['ABERTA', 'VENCIDA', 'PAGA', 'CANCELADA'];

function BaixarForm({ conta, tipo, onDone, onCancel }) {
  const [pagoEm, setPagoEm] = useState(hojeISO());
  const [formaPagamento, setFormaPagamento] = useState('PIX');
  const [erro, setErro] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErro(null);
    try {
      await api.post(`/financeiro/${tipo}/${conta.id}/baixar`, { pagoEm, formaPagamento });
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
        {conta.descricao} — <strong>{formatMoeda(conta.valor)}</strong> · vencimento {formatData(conta.vencimento)}
      </p>
      <Field label={tipo === 'receber' ? 'Data do recebimento' : 'Data do pagamento'}>
        <input type="date" value={pagoEm} onChange={(e) => setPagoEm(e.target.value)} />
      </Field>
      <Field label="Forma de pagamento">
        <select value={formaPagamento} onChange={(e) => setFormaPagamento(e.target.value)}>
          {FORMAS.map((f) => (
            <option key={f} value={f}>
              {f.charAt(0) + f.slice(1).toLowerCase()}
            </option>
          ))}
        </select>
      </Field>
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
          Voltar
        </button>
        <button type="submit" className="btn btn-success" disabled={busy}>
          {busy ? 'Baixando…' : 'Confirmar baixa'}
        </button>
      </div>
    </form>
  );
}

function LancamentoForm({ tipo, onDone, onCancel }) {
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [vencimento, setVencimento] = useState(hojeISO());
  const [erro, setErro] = useState(null);
  const [erros, setErros] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const v = {};
    if (!descricao.trim()) v.descricao = 'Descreva o lançamento.';
    if (!valor || Number.isNaN(parseMoedaInput(valor)) || parseMoedaInput(valor) <= 0) v.valor = 'Informe um valor maior que zero.';
    if (!vencimento) v.vencimento = 'Informe o vencimento.';
    setErros(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    setErro(null);
    try {
      await api.post(`/financeiro/${tipo}`, { descricao: descricao.trim(), valor: parseMoedaInput(valor), vencimento });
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
      <Field label="Descrição *" error={erros.descricao}>
        <input value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder={tipo === 'receber' ? 'Ex.: serviço avulso' : 'Ex.: aluguel'} />
      </Field>
      <Field label="Valor (R$) *" error={erros.valor}>
        <input value={valor} onChange={(e) => setValor(maskMoedaInput(e.target.value))} placeholder="0,00" inputMode="numeric" aria-label="Valor em reais" />
      </Field>
      <Field label="Vencimento *" error={erros.vencimento}>
        <input type="date" value={vencimento} onChange={(e) => setVencimento(e.target.value)} />
      </Field>
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
          Voltar
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Lançando…' : 'Lançar conta'}
        </button>
      </div>
    </form>
  );
}

function ContasTab({ tipo }) {
  const { toastSucesso, toastErro } = useToast();
  const [status, setStatus] = useState('');
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [aplicado, setAplicado] = useState({ status: '', de: '', ate: '' });
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState({ chave: 'vencimento', dir: 'asc' });
  const [exportando, setExportando] = useState(false);
  const [baixando, setBaixando] = useState(null);
  const [lancando, setLancando] = useState(false);
  const [sucesso, setSucesso] = useState(null);

  const { data, loading, error, reload } = useApi(
    `/financeiro/${tipo}${qs({ status: aplicado.status, de: aplicado.de, ate: aplicado.ate, page, size: 10, sort: sortParam(sort, 'vencimento,asc') })}`,
  );

  useKeyboardShortcuts({ onNew: () => setLancando(true) });

  const aoOrdenar = (chave) => {
    setSort((atual) => toggleSort(atual, chave));
    setPage(0);
  };

  const exportar = async () => {
    setExportando(true);
    try {
      const todas = await fetchAllPages(
        (pg, size) => `/financeiro/${tipo}${qs({ status: aplicado.status, de: aplicado.de, ate: aplicado.ate, page: pg, size, sort: sortParam(sort, 'vencimento,asc') })}`,
        (path) => api.get(path),
      );
      const n = exportCsv(csvFilename(`contas-${tipo}`), [
        { header: 'Descrição', value: 'descricao' },
        { header: 'Parcela', value: (c) => (c.totalParcelas ? `${c.parcelaNumero}/${c.totalParcelas}` : '') },
        { header: 'Vencimento', value: (c) => formatData(c.vencimento) },
        { header: 'Valor', value: (c) => formatMoeda(c.valor) },
        { header: 'Status', value: 'status' },
        { header: 'Pago em', value: (c) => formatData(c.pagoEm) },
        { header: 'Forma de pagamento', value: 'formaPagamento' },
        { header: 'Origem', value: 'origemTipo' },
      ], todas);
      toastSucesso(`${n} conta(s) exportada(s) para CSV.`);
    } catch (e) {
      toastErro(e.message || 'Não foi possível exportar o CSV.');
    } finally {
      setExportando(false);
    }
  };
  const lista = pageContent(data);
  const meta = pageMeta(data);
  const totalAberto = useMemo(
    () => lista.filter((c) => c.status === 'ABERTA' || c.status === 'VENCIDA').reduce((a, c) => a + (Number(c.valor) || 0), 0),
    [lista],
  );

  return (
    <div>
      <div className="page-actions" style={{ justifyContent: 'flex-end', marginBottom: 10 }}>
        <ExportCsvButton onExport={exportar} busy={exportando} />
        <button type="button" className="btn btn-primary" onClick={() => setLancando(true)}>
          + Lançamento manual
        </button>
      </div>
      <SuccessAlert message={sucesso} />
      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(0);
          setAplicado({ status, de, ate });
        }}
      >
        <Field label="Status">
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Todos</option>
            {STATUS_CONTA.map((s) => (
              <option key={s} value={s}>
                {s.charAt(0) + s.slice(1).toLowerCase()}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Vencimento de">
          <input type="date" value={de} onChange={(e) => setDe(e.target.value)} />
        </Field>
        <Field label="Até">
          <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
        </Field>
        <button type="submit" className="btn btn-primary">
          Filtrar
        </button>
      </form>

      <ErrorAlert error={error} onRetry={reload} />
      {loading ? (
        <SkeletonRows />
      ) : lista.length === 0 ? (
        <EmptyState message="Nenhuma conta encontrada para este filtro." />
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <SortableTh label="Descrição" chave="descricao" sort={sort} onSort={aoOrdenar} />
                  <th>Parcela</th>
                  <SortableTh label="Vencimento" chave="vencimento" sort={sort} onSort={aoOrdenar} />
                  <SortableTh label="Valor" chave="valor" sort={sort} onSort={aoOrdenar} className="num" />
                  <th>Status</th>
                  <th>Baixa</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((c) => (
                  <tr key={c.id} className={c.status === 'VENCIDA' ? 'row-alert' : ''}>
                    <td>{c.descricao}</td>
                    <td>{c.totalParcelas ? `${c.parcelaNumero}/${c.totalParcelas}` : '—'}</td>
                    <td>{formatData(c.vencimento)}</td>
                    <td className="num">{formatMoeda(c.valor)}</td>
                    <td>
                      <StatusBadge status={c.status} />
                    </td>
                    <td>{c.pagoEm ? `${formatData(c.pagoEm)} · ${c.formaPagamento || ''}` : '—'}</td>
                    <td>
                      {(c.status === 'ABERTA' || c.status === 'VENCIDA') && (
                        <button type="button" className="btn btn-success btn-sm" onClick={() => setBaixando(c)}>
                          Baixar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="pagination-info">Total em aberto nesta página: {formatMoeda(totalAberto)}</p>
        </>
      )}
      <Pagination page={page} totalPages={meta.totalPages} totalElements={meta.totalElements} onChange={setPage} />

      {baixando && (
        <Modal title={tipo === 'receber' ? 'Baixar conta a receber' : 'Baixar conta a pagar'} onClose={() => setBaixando(null)}>
          <BaixarForm
            conta={baixando}
            tipo={tipo}
            onCancel={() => setBaixando(null)}
            onDone={() => {
              setBaixando(null);
              setSucesso('Baixa registrada com sucesso.');
              toastSucesso('Baixa registrada com sucesso.');
              reload();
            }}
          />
        </Modal>
      )}
      {lancando && (
        <Modal title={tipo === 'receber' ? 'Nova conta a receber' : 'Nova conta a pagar'} onClose={() => setLancando(false)}>
          <LancamentoForm
            tipo={tipo}
            onCancel={() => setLancando(false)}
            onDone={() => {
              setLancando(false);
              setSucesso('Lançamento criado.');
              reload();
            }}
          />
        </Modal>
      )}
    </div>
  );
}

function FluxoCaixaTab() {
  const [de, setDe] = useState(() => `${new Date().getFullYear()}-01-01`);
  const [ate, setAte] = useState(hojeISO());
  const [aplicado, setAplicado] = useState({ de, ate });
  const { data, loading, error, reload } = useApi(`/financeiro/fluxo-caixa${qs(aplicado)}`);

  const realizado = data?.realizado || [];
  const previsto = data?.previsto || [];
  const meses = useMemo(() => {
    const map = new Map();
    realizado.forEach((r) => map.set(r.mes, { mes: r.mes, rEntradas: r.entradas, rSaidas: r.saidas, rSaldo: r.saldo }));
    previsto.forEach((p) => {
      const atual = map.get(p.mes) || { mes: p.mes };
      map.set(p.mes, { ...atual, pEntradas: p.entradas, pSaidas: p.saidas, pSaldo: p.saldo });
    });
    return [...map.values()].sort((a, b) => String(a.mes).localeCompare(String(b.mes)));
  }, [data]);

  const chart = meses.map((m) => ({
    label: rotuloPeriodo(m.mes),
    values: [
      { name: 'Entradas realizadas', value: m.rEntradas || 0, color: '#16a34a' },
      { name: 'Saídas realizadas', value: m.rSaidas || 0, color: '#dc2626' },
      { name: 'Entradas previstas', value: m.pEntradas || 0, color: '#86efac' },
      { name: 'Saídas previstas', value: m.pSaidas || 0, color: '#fca5a5' },
    ],
  }));

  return (
    <div>
      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          setAplicado({ de, ate });
        }}
      >
        <Field label="De">
          <input type="date" value={de} onChange={(e) => setDe(e.target.value)} />
        </Field>
        <Field label="Até">
          <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
        </Field>
        <button type="submit" className="btn btn-primary">
          Consultar
        </button>
      </form>
      <ErrorAlert error={error} onRetry={reload} />
      {loading ? (
        <SkeletonRows rows={4} />
      ) : meses.length === 0 ? (
        <EmptyState message="Sem movimentações no período." />
      ) : (
        <>
          <BarChart data={chart} />
          <div className="table-wrap" style={{ marginTop: 14 }}>
            <table>
              <thead>
                <tr>
                  <th>Mês</th>
                  <th className="num">Entradas realizadas</th>
                  <th className="num">Saídas realizadas</th>
                  <th className="num">Saldo realizado</th>
                  <th className="num">Entradas previstas</th>
                  <th className="num">Saídas previstas</th>
                  <th className="num">Saldo previsto</th>
                </tr>
              </thead>
              <tbody>
                {meses.map((m) => (
                  <tr key={m.mes}>
                    <td>{rotuloPeriodo(m.mes)}</td>
                    <td className="num">{formatMoeda(m.rEntradas)}</td>
                    <td className="num">{formatMoeda(m.rSaidas)}</td>
                    <td className="num">{formatMoeda(m.rSaldo)}</td>
                    <td className="num">{formatMoeda(m.pEntradas)}</td>
                    <td className="num">{formatMoeda(m.pSaidas)}</td>
                    <td className="num">{formatMoeda(m.pSaldo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function InadimplenciaTab() {
  const { data, loading, error, reload } = useApi('/financeiro/inadimplencia');
  const contas = Array.isArray(data) ? data : data?.contas || data?.content || [];
  const total = data?.total ?? contas.reduce((a, c) => a + (Number(c.valor) || 0), 0);

  return (
    <div>
      <ErrorAlert error={error} onRetry={reload} />
      {loading ? (
        <SkeletonRows />
      ) : contas.length === 0 ? (
        <EmptyState message="Nenhuma conta vencida em aberto. Tudo em dia!" />
      ) : (
        <>
          <div className="alert alert-warning">
            Total inadimplente: <strong>{formatMoeda(total)}</strong> em {contas.length} conta(s) vencida(s).
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Descrição</th>
                  <th>Vencimento</th>
                  <th className="num">Dias de atraso</th>
                  <th className="num">Valor</th>
                </tr>
              </thead>
              <tbody>
                {contas.map((c) => (
                  <tr key={c.id} className="row-alert">
                    <td>{c.descricao}</td>
                    <td>{formatData(c.vencimento)}</td>
                    <td className="num">{c.diasAtraso ?? '—'}</td>
                    <td className="num">{formatMoeda(c.valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export function Financeiro() {
  const [aba, setAba] = useState('receber');
  const abas = [
    { id: 'receber', label: 'Contas a receber' },
    { id: 'pagar', label: 'Contas a pagar' },
    { id: 'fluxo', label: 'Fluxo de caixa' },
    { id: 'inadimplencia', label: 'Inadimplência' },
  ];

  return (
    <>
      <PageHeader title="Financeiro" subtitle="Contas, baixas, fluxo de caixa e inadimplência." />
      <div className="card">
        <div className="tabs" role="tablist">
          {abas.map((a) => (
            <button
              key={a.id}
              type="button"
              role="tab"
              aria-selected={aba === a.id}
              className={`tab ${aba === a.id ? 'tab-active' : ''}`}
              onClick={() => setAba(a.id)}
            >
              {a.label}
            </button>
          ))}
        </div>
        {aba === 'receber' && <ContasTab tipo="receber" />}
        {aba === 'pagar' && <ContasTab tipo="pagar" />}
        {aba === 'fluxo' && <FluxoCaixaTab />}
        {aba === 'inadimplencia' && <InadimplenciaTab />}
      </div>
    </>
  );
}
