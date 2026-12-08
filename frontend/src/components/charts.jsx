// Gráficos leves em SVG próprio (sem dependência externa).
import { formatMoeda } from '../utils/format.js';

function niceMax(v) {
  if (v <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return nice * pow;
}

/**
 * Gráfico de barras agrupadas.
 * data: [{ label, values: [{ name, value, color }] }]
 */
export function BarChart({ data = [], height = 220, emptyMessage = 'Sem dados no período.' }) {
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

  return (
    <div className="chart-scroll">
      <svg width={width} height={height} role="img" aria-label="Gráfico de barras">
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={padL} x2={width - padL} y1={padT + plotH * (1 - f)} y2={padT + plotH * (1 - f)} stroke="#e2e8f0" />
            <text x={padL} y={padT + plotH * (1 - f) - 3} fontSize="9" fill="#64748b">
              {formatMoeda(max * f)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const gx = padL + i * groupW + groupW / 2;
          return (
            <g key={i}>
              {d.values.map((v, j) => {
                const h = ((Number(v.value) || 0) / max) * plotH;
                const x = gx - (barW * seriesCount) / 2 + j * barW;
                return (
                  <rect key={j} x={x} y={padT + plotH - h} width={Math.max(barW - 3, 4)} height={h} rx="3" fill={v.color}>
                    <title>{`${d.label} · ${v.name}: ${formatMoeda(v.value)}`}</title>
                  </rect>
                );
              })}
              <text x={gx} y={height - 8} textAnchor="middle" fontSize="10" fill="#475569">
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
      <ChartLegend data={data} />
    </div>
  );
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

/** Gráfico de linhas simples: data = [{ label, value }], uma ou mais séries. */
export function LineChart({ series = [], height = 200, emptyMessage = 'Sem dados no período.' }) {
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

  return (
    <div className="chart-scroll">
      <svg width={width} height={height} role="img" aria-label="Gráfico de linhas">
        <line x1={pad} x2={width - pad} y1={y(0)} y2={y(0)} stroke="#cbd5e1" strokeDasharray="3 3" />
        {series.map((s) => (
          <g key={s.name}>
            <polyline
              fill="none"
              stroke={s.color}
              strokeWidth="2.5"
              points={s.points.map((p, i) => `${x(i)},${y(Number(p.value) || 0)}`).join(' ')}
            />
            {s.points.map((p, i) => (
              <circle key={i} cx={x(i)} cy={y(Number(p.value) || 0)} r="3.5" fill={s.color}>
                <title>{`${p.label} · ${s.name}: ${formatMoeda(p.value)}`}</title>
              </circle>
            ))}
          </g>
        ))}
        {labels.map((l, i) => (
          <text key={i} x={x(i)} y={height - 6} textAnchor="middle" fontSize="10" fill="#475569">
            {l}
          </text>
        ))}
      </svg>
      {series.length > 1 && (
        <div className="chart-legend">
          {series.map((s) => (
            <span key={s.name}>
              <i style={{ background: s.color }} /> {s.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
