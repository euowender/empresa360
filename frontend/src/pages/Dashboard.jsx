import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../hooks/useApi.js';
import { formatMoeda } from '../utils/format.js';
import { formatVariacao, previousRange, rangeForDays, sumField, variacaoPercentual } from '../utils/period.js';
import { ErrorAlert, PageHeader, PeriodoSelector, SkeletonRows } from '../components/ui.jsx';
import { BarChart, LineChart } from '../components/charts.jsx';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function rotuloPeriodo(periodo) {
  if (!periodo) return '';
  const m = String(periodo).match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/);
  if (!m) return String(periodo);
  if (m[3]) return `${m[3]}/${m[2]}`;
  return `${MESES[Number(m[2]) - 1]}/${m[1].slice(2)}`;
}

function Delta({ atual, anterior, rotulo }) {
  const v = variacaoPercentual(atual, anterior);
  if (v === null) return null;
  const classe = v > 0 ? 'stat-delta-up' : v < 0 ? 'stat-delta-down' : 'stat-delta-flat';
  const seta = v > 0 ? '▲' : v < 0 ? '▼' : '■';
  return (
    <div className={`stat-delta ${classe}`} aria-label={`${rotulo}: ${formatVariacao(v)} em relação ao período anterior`}>
      {seta} {formatVariacao(v)} <span style={{ fontWeight: 400 }}>vs. período anterior</span>
    </div>
  );
}

export function Dashboard() {
  const [dias, setDias] = useState(30);
  const periodo = useMemo(() => rangeForDays(dias), [dias]);
  const anterior = useMemo(() => previousRange(periodo), [periodo]);
  const agrupar = dias <= 30 ? 'DIA' : 'MES';

  const resumo = useApi('/dashboard/resumo');
  const vendas = useApi(`/relatorios/vendas-por-periodo?de=${periodo.de}&ate=${periodo.ate}&agrupar=${agrupar}`);
  const vendasAnterior = useApi(`/relatorios/vendas-por-periodo?de=${anterior.de}&ate=${anterior.ate}&agrupar=${agrupar}`);
  const fluxo = useApi(`/financeiro/fluxo-caixa?de=${periodo.de}&ate=${periodo.ate}`);

  const dadosVendas = useMemo(
    () =>
      (Array.isArray(vendas.data) ? vendas.data : []).map((v) => ({
        label: rotuloPeriodo(v.periodo),
        values: [{ name: 'Vendas', value: Number(v.totalVendas) || 0, color: '#1d4ed8' }],
      })),
    [vendas.data],
  );

  const totais = useMemo(() => {
    const atualVendas = sumField(vendas.data, 'totalVendas');
    const atualPedidos = sumField(vendas.data, 'quantidadePedidos');
    const antVendas = sumField(vendasAnterior.data, 'totalVendas');
    const antPedidos = sumField(vendasAnterior.data, 'quantidadePedidos');
    return {
      atualVendas,
      atualPedidos,
      antVendas,
      antPedidos,
      ticketAtual: atualPedidos > 0 ? atualVendas / atualPedidos : 0,
      ticketAnterior: antPedidos > 0 ? antVendas / antPedidos : 0,
    };
  }, [vendas.data, vendasAnterior.data]);

  const dadosFluxo = useMemo(() => {
    const realizado = fluxo.data?.realizado || [];
    return [
      { name: 'Entradas realizadas', color: '#16a34a', points: realizado.map((r) => ({ label: rotuloPeriodo(r.mes), value: r.entradas })) },
      { name: 'Saídas realizadas', color: '#dc2626', points: realizado.map((r) => ({ label: rotuloPeriodo(r.mes), value: r.saidas })) },
      { name: 'Saldo', color: '#1d4ed8', points: realizado.map((r) => ({ label: rotuloPeriodo(r.mes), value: r.saldo })) },
    ];
  }, [fluxo.data]);

  const r = resumo.data || {};
  const comparando = !vendasAnterior.loading && !vendasAnterior.error;

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="Visão geral do negócio. Passe o mouse ou use o teclado nos gráficos para ver os valores."
        actions={<PeriodoSelector dias={dias} onChange={setDias} />}
      />
      <ErrorAlert error={resumo.error} onRetry={resumo.reload} />

      {resumo.loading ? (
        <SkeletonRows rows={3} />
      ) : (
        <div className="grid grid-cards">
          <div className="stat-card">
            <div className="stat-label">Vendas ({dias} dias)</div>
            <div className="stat-value">{formatMoeda(totais.atualVendas)}</div>
            {comparando && <Delta atual={totais.atualVendas} anterior={totais.antVendas} rotulo="Vendas" />}
          </div>
          <div className="stat-card">
            <div className="stat-label">Pedidos ({dias} dias)</div>
            <div className="stat-value">{totais.atualPedidos}</div>
            {comparando && <Delta atual={totais.atualPedidos} anterior={totais.antPedidos} rotulo="Pedidos" />}
          </div>
          <div className="stat-card">
            <div className="stat-label">Ticket médio ({dias} dias)</div>
            <div className="stat-value">{formatMoeda(totais.ticketAtual)}</div>
            {comparando && <Delta atual={totais.ticketAtual} anterior={totais.ticketAnterior} rotulo="Ticket médio" />}
          </div>
          <div className="stat-card">
            <div className="stat-label">A receber (aberto)</div>
            <div className="stat-value">{formatMoeda(r.contasReceberAbertas)}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">A pagar (aberto)</div>
            <div className="stat-value">{formatMoeda(r.contasPagarAbertas)}</div>
          </div>
          <div className={`stat-card ${Number(r.produtosAbaixoMinimo) > 0 ? 'stat-alert' : ''}`}>
            <div className="stat-label">Produtos abaixo do mínimo</div>
            <div className="stat-value">{r.produtosAbaixoMinimo ?? '—'}</div>
            {Number(r.produtosAbaixoMinimo) > 0 && <Link to="/produtos?abaixoMinimo=1">Ver alertas de estoque →</Link>}
          </div>
          <div className="stat-card">
            <div className="stat-label">Clientes</div>
            <div className="stat-value">{r.totalClientes ?? '—'}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Produtos</div>
            <div className="stat-value">{r.totalProdutos ?? '—'}</div>
          </div>
        </div>
      )}

      <div className="grid grid-2" style={{ marginTop: 16 }}>
        <section className="card">
          <h2>Vendas — últimos {dias} dias</h2>
          {vendas.loading ? <SkeletonRows rows={4} /> : <ErrorAlert error={vendas.error} onRetry={vendas.reload} />}
          {!vendas.loading && !vendas.error && <BarChart data={dadosVendas} titulo={`Vendas dos últimos ${dias} dias`} />}
        </section>
        <section className="card">
          <h2>Fluxo de caixa realizado</h2>
          {fluxo.loading ? <SkeletonRows rows={4} /> : <ErrorAlert error={fluxo.error} onRetry={fluxo.reload} />}
          {!fluxo.loading && !fluxo.error && <LineChart series={dadosFluxo} titulo="Fluxo de caixa realizado" />}
        </section>
      </div>
    </>
  );
}
