// Gráficos interativos em SVG/JS puro (sem dependência externa):
// hover/foco mostra tooltip, pontos acessíveis por teclado e tabela
// equivalente para leitores de tela.
import { useState } from 'react';
import { formatMoeda } from '../utils/format.js';

function niceMax(v) {
  if (v <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return nice * pow;
}

function ChartLegend({ data }) {
  const series = [];
  data.forEach((d) =>
    d.values.forEach((v) => {
      if (!series.some((s) => s.name === v.name)) series.push(v);
    }),
  );
  if (series.length <= 1) return null;
  return (
    <div className="chart-legend">
      {series.map((s) => (
        <span key={s.name}>
          <i style={{ background: s.color }} /> {s.name}
        </span>
      ))}
    </div>
  );
}

/** Gráfico de barras agrupadas interativo. data: [{ label, values: [{ name, value, color }] }] */
export function BarChart({ data = [], height = 220, emptyMessage = 'Sem dados no período.', titulo = 'Gráfico de barras' }) {
  const [ativo, setAtivo] = useState(null);
  if (!data.length) return <div className="empty-state">{emptyMessage}</div>;
  const width = Math.max(320, data.length * 64);
  const padL = 8;
  const padB = 28;
  const padT = 14;
  const plotH = height - padB - padT;
  const max = niceMax(Math.max(...data.flatMap((d) => d.values.map((v) => Number(v.value) || 0)), 0));
  const groupW = (width - padL * 2) / data.length;
  const seriesCount = Math.max(...data.map((d) => d.values.length), 1);
  const barW = Math.min(26, (groupW * 0.7) / seriesCount);
  const tooltip = ativo != null ? {
    texto: `${data[ativo.group].label} · ${data[ativo.group].values[ativo.serie].name}: ${formatMoeda(data[ativo.group].values[ativo.serie].value)}`,
    x: padL + ativo.group * groupW + groupW / 2,
    y: padT + plotH - ((Number(data[ativo.group].values[ativo.serie].value) || 0) / max) * plotH,
  } : null;
  return (
    <div className="chart-scroll">
      <svg width={width} height={height} role="img" aria-label={titulo}>
        <desc>Use a tabela de dados abaixo do gráfico para os valores exatos.</desc>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={padL} x2={width - padL} y1={padT + plotH * (1 - f)} y2={padT + plotH * (1 - f)} stroke="currentColor" opacity="0.12" />
            <text x={padL} y={padT + plotH * (1 - f) - 3} fontSize="9" fill="currentColor" opacity="0.55">{formatMoeda(max * f)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const gx = padL + i * groupW + groupW / 2;
          return (
            <g key={i}>
              {d.values.map((v, j) => {
                const h = ((Number(v.value) || 0) / max) * plotH;
                const x = gx - (barW * seriesCount) / 2 + j * barW;
                const estaAtivo = ativo?.group === i && ativo?.serie === j;
                return (
                  <rect key={j} x={x} y={padT + plotH - h} width={Math.max(barW - 3, 4)} height={h} rx="3" fill={v.color}
                    opacity={ativo == null || estaAtivo ? 1 : 0.45} tabIndex={0} role="button"
                    aria-label={`${d.label}, ${v.name}: ${formatMoeda(v.value)}`}
                    onMouseEnter={() => setAtivo({ group: i, serie: j })} onMouseLeave={() => setAtivo(null)}
                    onFocus={() => setAtivo({ group: i, serie: j })} onBlur={() => setAtivo(null)}>
                    <title>{`${d.label} · ${v.name}: ${formatMoeda(v.value)}`}</title>
                  </rect>
                );
              })}
              <text x={gx} y={height - 8} textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.7">{d.label}</text>
            </g>
          );
        })}
        {tooltip && (
          <g pointerEvents="none">
            <rect x={Math.min(Math.max(tooltip.x - 70, 2), width - 142)} y={Math.max(tooltip.y - 34, 2)} width="140" height="24" rx="5" className="chart-tooltip-box" />
            <text x={Math.min(Math.max(tooltip.x, 72), width - 72)} y={Math.max(tooltip.y - 18, 18)} textAnchor="middle" fontSize="10" className="chart-tooltip-text">{tooltip.texto}</text>
          </g>
        )}
      </svg>
      <ChartLegend data={data} />
      <table className="sr-only">
        <caption>{titulo} — dados</caption>
        <thead><tr><th>Período</th>{data[0].values.map((v) => <th key={v.name}>{v.name}</th>)}</tr></thead>
        <tbody>{data.map((d) => (<tr key={d.label}><td>{d.label}</td>{d.values.map((v) => <td key={v.name}>{formatMoeda(v.value)}</td>)}</tr>))}</tbody>
      </table>
    </div>
  );
}

/** Gráfico de linhas interativo: series = [{ name, color, points: [{ label, value }] }]. */
export function LineChart({ series = [], height = 200, emptyMessage = 'Sem dados no período.', titulo = 'Gráfico de linhas' }) {
  const [ativo, setAtivo] = useState(null);
  const all = series.flatMap((s) => s.points.map((p) => Number(p.value) || 0));
  if (!all.length) return <div className="empty-state">{emptyMessage}</div>;
  const labels = series[0]?.points.map((p) => p.label) || [];
  const width = Math.max(320, labels.length * 64);
  const pad = 12;
  const padB = 26;
  const plotH = height - padB - pad;
  const max = niceMax(Math.max(...all, 0));
  const min = Math.min(...all, 0);
  const range = max - min || 1;
  const x = (i) => pad + (labels.length <= 1 ? (width - pad * 2) / 2 : (i / (labels.length - 1)) * (width - pad * 2));
  const y = (v) => pad + plotH * (1 - (v - min) / range);
  const pontoAtivo = ativo != null ? series[ativo.serie].points[ativo.ponto] : null;
  const tooltip = pontoAtivo ? { texto: `${pontoAtivo.label} · ${series[ativo.serie].name}: ${formatMoeda(pontoAtivo.value)}`, x: x(ativo.ponto), y: y(Number(pontoAtivo.value) || 0) } : null;
  return (
    <div className="chart-scroll">
      <svg width={width} height={height} role="img" aria-label={titulo}>
        <desc>Use a tabela de dados abaixo do gráfico para os valores exatos.</desc>
        <line x1={pad} x2={width - pad} y1={y(0)} y2={y(0)} stroke="currentColor" opacity="0.25" strokeDasharray="3 3" />
        {series.map((s, si) => (
          <g key={s.name}>
            <polyline fill="none" stroke={s.color} strokeWidth="2.5" opacity={ativo == null || ativo.serie === si ? 1 : 0.35}
              points={s.points.map((p, i) => `${x(i)},${y(Number(p.value) || 0)}`).join(' ')} />
            {s.points.map((p, i) => {
              const estaAtivo = ativo?.serie === si && ativo?.ponto === i;
              return (
                <circle key={i} cx={x(i)} cy={y(Number(p.value) || 0)} r={estaAtivo ? 6 : 3.5} fill={s.color} tabIndex={0} role="button"
                  aria-label={`${p.label}, ${s.name}: ${formatMoeda(p.value)}`}
                  onMouseEnter={() => setAtivo({ serie: si, ponto: i })} onMouseLeave={() => setAtivo(null)}
                  onFocus={() => setAtivo({ serie: si, ponto: i })} onBlur={() => setAtivo(null)}>
                  <title>{`${p.label} · ${s.name}: ${formatMoeda(p.value)}`}</title>
                </circle>
              );
            })}
          </g>
        ))}
        {labels.map((l, i) => (<text key={i} x={x(i)} y={height - 6} textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.7">{l}</text>))}
        {tooltip && (
          <g pointerEvents="none">
            <rect x={Math.min(Math.max(tooltip.x - 80, 2), width - 162)} y={Math.max(tooltip.y - 36, 2)} width="160" height="24" rx="5" className="chart-tooltip-box" />
            <text x={Math.min(Math.max(tooltip.x, 82), width - 82)} y={Math.max(tooltip.y - 20, 18)} textAnchor="middle" fontSize="10" className="chart-tooltip-text">{tooltip.texto}</text>
          </g>
        )}
      </svg>
      {series.length > 1 && (
        <div className="chart-legend">{series.map((s) => (<span key={s.name}><i style={{ background: s.color }} /> {s.name}</span>))}</div>
      )}
      <table className="sr-only">
        <caption>{titulo} — dados</caption>
        <thead><tr><th>Período</th>{series.map((s) => <th key={s.name}>{s.name}</th>)}</tr></thead>
        <tbody>{labels.map((l, i) => (<tr key={l}><td>{l}</td>{series.map((s) => <td key={s.name}>{formatMoeda(s.points[i]?.value)}</td>)}</tr>))}</tbody>
      </table>
    </div>
  );
}
