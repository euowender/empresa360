import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../hooks/useApi.js';
import { formatMoeda, hojeISO } from '../utils/format.js';
import { ErrorAlert, PageHeader, SkeletonRows } from '../components/ui.jsx';
import { BarChart, LineChart } from '../components/charts.jsx';

function periodoPadrao() {
  const hoje = new Date();
  const inicio = new Date(hoje.getFullYear(), hoje.getMonth() - 5, 1);
  const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { de: fmt(inicio), ate: hojeISO() };
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function rotuloPeriodo(periodo) {
  if (!periodo) return '';
  const m = String(periodo).match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/);
  if (!m) return String(periodo);
  if (m[3]) return `${m[3]}/${m[2]}`;
  return `${MESES[Number(m[2]) - 1]}/${m[1].slice(2)}`;
}

export function Dashboard() {
  const [periodo] = useState(periodoPadrao);
  const resumo = useApi('/dashboard/resumo');
  const vendas = useApi(`/relatorios/vendas-por-periodo?de=${periodo.de}&ate=${periodo.ate}&agrupar=MES`);
  const fluxo = useApi(`/financeiro/fluxo-caixa?de=${periodo.de}&ate=${periodo.ate}`);

  const dadosVendas = useMemo(
    () =>
      (Array.isArray(vendas.data) ? vendas.data : []).map((v) => ({
        label: rotuloPeriodo(v.periodo),
        values: [{ name: 'Vendas', value: Number(v.totalVendas) || 0, color: '#1d4ed8' }],
      })),
    [vendas.data],
  );

  const dadosFluxo = useMemo(() => {
    const realizado = fluxo.data?.realizado || [];
    return [
      { name: 'Entradas realizadas', color: '#16a34a', points: realizado.map((r) => ({ label: rotuloPeriodo(r.mes), value: r.entradas })) },
      { name: 'Saídas realizadas', color: '#dc2626', points: realizado.map((r) => ({ label: rotuloPeriodo(r.mes), value: r.saidas })) },
      { name: 'Saldo', color: '#1d4ed8', points: realizado.map((r) => ({ label: rotuloPeriodo(r.mes), value: r.saldo })) },
    ];
  }, [fluxo.data]);

  const r = resumo.data || {};

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Visão geral do negócio neste mês." />
      <ErrorAlert error={resumo.error} onRetry={resumo.reload} />

      {resumo.loading ? (
        <SkeletonRows rows={3} />
      ) : (
        <div className="grid grid-cards">
          <div className="stat-card">
            <div className="stat-label">Vendas do mês</div>
            <div className="stat-value">{formatMoeda(r.vendasMes)}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Pedidos no mês</div>
            <div className="stat-value">{r.pedidosMes ?? '—'}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Ticket médio</div>
            <div className="stat-value">{formatMoeda(r.ticketMedio)}</div>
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
          <h2>Vendas por mês (últimos 6 meses)</h2>
          {vendas.loading ? <SkeletonRows rows={4} /> : <ErrorAlert error={vendas.error} onRetry={vendas.reload} />}
          {!vendas.loading && !vendas.error && <BarChart data={dadosVendas} />}
        </section>
        <section className="card">
          <h2>Fluxo de caixa realizado</h2>
          {fluxo.loading ? <SkeletonRows rows={4} /> : <ErrorAlert error={fluxo.error} onRetry={fluxo.reload} />}
          {!fluxo.loading && !fluxo.error && <LineChart series={dadosFluxo} />}
        </section>
      </div>
    </>
  );
}
