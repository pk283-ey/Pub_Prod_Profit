import { useMemo, useState } from 'react';
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, ZAxis, Cell } from 'recharts';
import { ProductRow } from '@/lib/types';
import { formatMoney, formatPct } from '@/lib/formatters';
import { getDimensionColor } from '@/lib/colorMap';
import { EmptyState } from '@/components/common/EmptyState';

const DIMENSIONS = [
  { key: 'therapy_area', label: 'Therapy Area' },
  { key: 'product_group', label: 'Product Group' },
  { key: 'division', label: 'Division' },
];

interface TherapyAreaScatterProps {
  data: ProductRow[];
}

export const TherapyAreaScatter = ({ data }: TherapyAreaScatterProps) => {
  const [dimension, setDimension] = useState('therapy_area');

  const { chartData, medianSales, medianMargin } = useMemo(() => {
    const map = new Map<string, { sales: number; margin: number; volume: number }>();
    data.forEach(r => {
      const key = (r as any)[dimension] || 'Unknown';
      const ex = map.get(key) || { sales: 0, margin: 0, volume: 0 };
      ex.sales += r.sales || 0;
      ex.margin += r.margin || 0;
      ex.volume += r.sales_volume || 0;
      map.set(key, ex);
    });

    const arr = Array.from(map.entries())
      .map(([name, v]) => ({
        name,
        sales: v.sales,
        margin_pct: v.sales ? (v.margin / v.sales) * 100 : 0,
        volume: v.volume,
        fill: getDimensionColor(name),
      }))
      .sort((a, b) => b.sales - a.sales);

    const salesValues = arr.map(a => a.sales).sort((a, b) => a - b);
    const marginValues = arr.map(a => a.margin_pct).sort((a, b) => a - b);
    const medianSales = salesValues[Math.floor(salesValues.length / 2)] || 0;
    const medianMargin = marginValues[Math.floor(marginValues.length / 2)] || 0;

    return { chartData: arr, medianSales, medianMargin };
  }, [data, dimension]);

  if (!chartData.length) return <EmptyState />;

  const selectedLabel = DIMENSIONS.find(d => d.key === dimension)?.label ?? 'Dimension';

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{selectedLabel} Analysis</h3>
        <select
          value={dimension}
          onChange={e => setDimension(e.target.value)}
          className="rounded-md border border-border bg-card px-3 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-primary/50"
        >
          {DIMENSIONS.map(d => <option key={d.key} value={d.key}>{d.label}</option>)}
        </select>
      </div>

      <ResponsiveContainer width="100%" height={320}>
        <ScatterChart margin={{ top: 20, right: 20, bottom: 10, left: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,32%,91%)" />
          <XAxis type="number" dataKey="sales" name="Sales" tickFormatter={(v: number) => `$${(v / 1e6).toFixed(0)}M`} tick={{ fontSize: 12 }} stroke="hsl(215,16%,47%)" />
          <YAxis type="number" dataKey="margin_pct" name="Margin %" tickFormatter={(v: number) => `${v.toFixed(0)}%`} tick={{ fontSize: 12 }} stroke="hsl(215,16%,47%)" />
          <ZAxis type="number" dataKey="volume" range={[50, 500]} />
          <Tooltip
            content={({ payload }) => {
              if (!payload?.length) return null;
              const d = payload[0].payload;
              return (
                <div className="rounded-md border border-border bg-card p-3 shadow-lg">
                  <p className="text-sm font-medium">{d.name}</p>
                  <p className="text-xs text-muted-foreground">Sales: <span className="font-mono text-primary">{formatMoney(d.sales)}</span></p>
                  <p className="text-xs text-muted-foreground">Margin: <span className="font-mono text-primary">{formatPct(d.margin_pct)}</span></p>
                  <p className="text-xs text-muted-foreground">Volume: <span className="font-mono">{d.volume.toLocaleString()}</span></p>
                </div>
              );
            }}
          />
          <ReferenceLine x={medianSales} stroke="#94A3B8" strokeDasharray="3 3" />
          <ReferenceLine y={medianMargin} stroke="#94A3B8" strokeDasharray="3 3" />
          <Scatter
            data={chartData}
            shape={(props: any) => {
              const { cx, cy, r, payload } = props;
              const radius = r ?? 8;
              if (!isFinite(cx) || !isFinite(cy)) return null;
              return (
                <g>
                  <circle cx={cx} cy={cy} r={radius} fill={payload.fill} fillOpacity={0.85} />
                  <text x={cx} y={cy - radius - 4} textAnchor="middle" fontSize={9} fill="#64748B">{payload.name}</text>
                </g>
              );
            }}
          >
            {chartData.map((entry, i) => (
              <Cell key={i} fill={entry.fill} />
            ))}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
};
