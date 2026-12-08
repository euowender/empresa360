import { useMemo, useState } from 'react';
import { qs } from '../api/client.js';
import { useApi, pageContent } from '../hooks/useApi.js';
import { formatData, formatMoeda, hojeISO } from '../utils/format.js';
import { BarChart } from '../components/charts.jsx';
import { rotuloPeriodo } from './Dashboard.jsx';
import { EmptyState, ErrorAlert, ExportCsvButton, Field, PageHeader, Pagination, SkeletonRows, SortableTh, StatusBadge } from '../components/ui.jsx';
import { csvFilename, exportCsv } from '../utils/csv.js';
import { paginateClient, sortRows, toggleSort } from '../utils/table.js';
import { useToast } from '../components/Toast.jsx';

function inicioDoAno() {
  return `${new Date().getFullYear()}-01-01`;
}

function VendasPeriodo() {
  const [de, setDe] = useState(inicioDoAno());
  const [ate, setAte] = useState(hojeISO());
  const [agrupar, setAgrupar] = useState('MES');
  const [aplicado, setAplicado] = useState({ de, ate, agrupar });
  const { toastSucesso } = useToast();
  const [sort, setSort] = useState({ chave: 'periodo', dir: 'asc' });
  const [page, setPage] = useState(0);
  const { data, loading, error, reload } = useApi(`/relatorios/vendas-por-periodo${qs(aplicado)}`);
  const linhas = Array.isArray(data) ? data : [];
  const ordenadas = useMemo(() => sortRows(linhas, sort.chave, sort.dir), [linhas, sort]);
  const pagina = useMemo(() => paginateClient(ordenadas, page, 12), [ordenadas, page]);
  const aoOrdenar = (chave) => { setSort((a) => toggleSort(a, chave)); setPage(0); };
  const exportar = () => {
    const n = exportCsv(csvFilename('vendas-por-periodo'), [
      { header: 'Período', value: (v) => rotuloPeriodo(v.periodo) },
      { header: 'Pedidos', value: 'quantidadePedidos' },
      { header: 'Total de vendas', value: (v) => formatMoeda(v.totalVendas) },
    ], ordenadas);
    toastSucesso(`${n} linha(s) exportada(s) para CSV.`);
  };

  const chart = useMemo(
    () =>
      linhas.map((v) => ({
        label: rotuloPeriodo(v.periodo),
        values: [{ name: 'Vendas', value: Number(v.totalVendas) || 0, color: '#1d4ed8' }],
      })),
    [data],
  );
  const totalGeral = linhas.reduce((a, v) => a + (Number(v.totalVendas) || 0), 0);
  const pedidosGeral = linhas.reduce((a, v) => a + (Number(v.quantidadePedidos) || 0), 0);

  return (
    <section className="card">
      <h2>Vendas por período</h2>
      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          setAplicado({ de, ate, agrupar });
        }}
      >
        <Field label="De">
          <input type="date" value={de} onChange={(e) => setDe(e.target.value)} />
        </Field>
        <Field label="Até">
          <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
        </Field>
        <Field label="Agrupar por">
          <select value={agrupar} onChange={(e) => setAgrupar(e.target.value)}>
            <option value="MES">Mês</option>
            <option value="DIA">Dia</option>
          </select>
        </Field>
        <button type="submit" className="btn btn-primary">
          Gerar
        </button>
        <ExportCsvButton onExport={exportar} disabled={linhas.length === 0} />
      </form>
      <ErrorAlert error={error} onRetry={reload} />
      {loading ? (
        <SkeletonRows rows={4} />
      ) : linhas.length === 0 ? (
        <EmptyState message="Sem vendas no período selecionado." />
      ) : (
        <>
          <BarChart data={chart} />
          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table>
              <thead>
                <tr>
                  <SortableTh label="Período" chave="periodo" sort={sort} onSort={aoOrdenar} />
                  <SortableTh label="Pedidos" chave="quantidadePedidos" sort={sort} onSort={aoOrdenar} className="num" />
                  <SortableTh label="Total de vendas" chave="totalVendas" sort={sort} onSort={aoOrdenar} className="num" />
                </tr>
              </thead>
              <tbody>
                {pagina.content.map((v, i) => (
                  <tr key={i}>
                    <td>{rotuloPeriodo(v.periodo)}</td>
                    <td className="num">{v.quantidadePedidos}</td>
                    <td className="num">{formatMoeda(v.totalVendas)}</td>
                  </tr>
                ))}
                <tr>
                  <td>
                    <strong>Total geral</strong>
                  </td>
                  <td className="num">
                    <strong>{pedidosGeral}</strong>
                  </td>
                  <td className="num">
                    <strong>{formatMoeda(totalGeral)}</strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <Pagination page={pagina.page} totalPages={pagina.totalPages} totalElements={pagina.totalElements} onChange={setPage} />
        </>
      )}
    </section>
  );
}

function TopProdutos() {
  const { toastSucesso } = useToast();
  const [limite, setLimite] = useState(10);
  const { data, loading, error, reload } = useApi(`/relatorios/top-produtos${qs({ limite })}`);
  const linhas = Array.isArray(data) ? data : [];

  return (
    <section className="card">
      <h2>Produtos mais vendidos</h2>
      <div className="toolbar">
        <Field label="Mostrar">
          <select value={limite} onChange={(e) => setLimite(Number(e.target.value))}>
            <option value={5}>Top 5</option>
            <option value={10}>Top 10</option>
            <option value={20}>Top 20</option>
          </select>
        </Field>
        <ExportCsvButton
          disabled={linhas.length === 0}
          onExport={() => {
            const n = exportCsv(csvFilename('top-produtos'), [
              { header: 'Produto', value: 'nome' },
              { header: 'Quantidade vendida', value: 'quantidadeVendida' },
              { header: 'Receita', value: (pr) => formatMoeda(pr.receita) },
            ], linhas);
            toastSucesso(`${n} produto(s) exportado(s) para CSV.`);
          }}
        />
      </div>
      <ErrorAlert error={error} onRetry={reload} />
      {loading ? (
        <SkeletonRows rows={4} />
      ) : linhas.length === 0 ? (
        <EmptyState message="Ainda não há vendas registradas." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Produto</th>
                <th className="num">Quantidade vendida</th>
                <th className="num">Receita</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((p, i) => (
                <tr key={p.produtoId ?? i}>
                  <td>{i + 1}</td>
                  <td>{p.nome}</td>
                  <td className="num">{p.quantidadeVendida}</td>
                  <td className="num">{formatMoeda(p.receita)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function TopClientes() {
  const { toastSucesso } = useToast();
  const [limite, setLimite] = useState(10);
  const { data, loading, error, reload } = useApi(`/relatorios/top-clientes${qs({ limite })}`);
  const linhas = Array.isArray(data) ? data : [];

  return (
    <section className="card">
      <h2>Clientes que mais compram</h2>
      <div className="toolbar">
        <Field label="Mostrar">
          <select value={limite} onChange={(e) => setLimite(Number(e.target.value))}>
            <option value={5}>Top 5</option>
            <option value={10}>Top 10</option>
            <option value={20}>Top 20</option>
          </select>
        </Field>
        <ExportCsvButton
          disabled={linhas.length === 0}
          onExport={() => {
            const n = exportCsv(csvFilename('top-clientes'), [
              { header: 'Cliente', value: 'nome' },
              { header: 'Pedidos', value: 'pedidos' },
              { header: 'Total comprado', value: (c) => formatMoeda(c.totalComprado) },
            ], linhas);
            toastSucesso(`${n} cliente(s) exportado(s) para CSV.`);
          }}
        />
      </div>
      <ErrorAlert error={error} onRetry={reload} />
      {loading ? (
        <SkeletonRows rows={4} />
      ) : linhas.length === 0 ? (
        <EmptyState message="Ainda não há compras de clientes registradas." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Cliente</th>
                <th className="num">Pedidos</th>
                <th className="num">Total comprado</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((c, i) => (
                <tr key={c.clienteId ?? i}>
                  <td>{i + 1}</td>
                  <td>{c.nome}</td>
                  <td className="num">{c.pedidos}</td>
                  <td className="num">{formatMoeda(c.totalComprado)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ContasVencendo() {
  const [dias, setDias] = useState(7);
  const { data, loading, error, reload } = useApi(`/relatorios/contas-vencendo${qs({ dias })}`);
  const linhas = pageContent(data);

  return (
    <section className="card">
      <h2>Contas vencendo</h2>
      <div className="toolbar">
        <Field label="Próximos dias">
          <select value={dias} onChange={(e) => setDias(Number(e.target.value))}>
            <option value={7}>7 dias</option>
            <option value={15}>15 dias</option>
            <option value={30}>30 dias</option>
          </select>
        </Field>
      </div>
      <ErrorAlert error={error} onRetry={reload} />
      {loading ? (
        <SkeletonRows rows={4} />
      ) : linhas.length === 0 ? (
        <EmptyState message={`Nenhuma conta vencendo nos próximos ${dias} dias.`} />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Descrição</th>
                <th>Tipo</th>
                <th>Vencimento</th>
                <th className="num">Valor</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((c) => (
                <tr key={`${c.origemTipo || ''}-${c.id}`}>
                  <td>{c.descricao}</td>
                  <td>{c.tipo ? (c.tipo === 'RECEBER' ? 'A receber' : 'A pagar') : c.origemTipo || '—'}</td>
                  <td>{formatData(c.vencimento)}</td>
                  <td className="num">{formatMoeda(c.valor)}</td>
                  <td>
                    <StatusBadge status={c.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function Relatorios() {
  return (
    <>
      <PageHeader title="Relatórios" subtitle="Vendas, rankings e vencimentos próximos." />
      <VendasPeriodo />
      <div className="grid grid-2">
        <TopProdutos />
        <TopClientes />
      </div>
      <ContasVencendo />
    </>
  );
}
