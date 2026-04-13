import { useMemo, useState } from 'react';
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, ZAxis } from 'recharts';
import { ProductRow } from '@/lib/types';
import { formatMoney, formatPct } from '@/lib/formatters';
import { getDimensionColor } from '@/lib/colorMap';
import { EmptyState } from '@/components/common/EmptyState';

interface TherapyAreaScatterProps {
  data: ProductRow[];
}

export const TherapyAreaScatter = ({ data }: TherapyAreaScatterProps) => {
  const [isTop, setIsTop] = useState(true);

  const { chartData, medianSales, medianMargin } = useMemo(() => {
    const map = new Map<string, { sales: number; margin: number; volume: number }>();
    data.forEach(r => {
      const ta = r.therapy_area || 'Unknown';
      const ex = map.get(ta) || { sales: 0, margin: 0, volume: 0 };
      ex.sales += r.sales || 0;
      ex.margin += r.margin || 0;
      ex.volume += r.sales_volume || 0;
      map.set(ta, ex);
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

    const half = Math.ceil(arr.length / 2);
    const displayed = isTop ? arr.slice(0, half) : arr.slice(half);

    const salesValues = arr.map(a => a.sales).sort((a, b) => a - b);
    const marginValues = arr.map(a => a.margin_pct).sort((a, b) => a - b);
    const medianSales = salesValues[Math.floor(salesValues.length / 2)] || 0;
    const medianMargin = marginValues[Math.floor(marginValues.length / 2)] || 0;

    return { chartData: displayed, medianSales, medianMargin };
  }, [data, isTop]);

  if (!chartData.length) return <EmptyState />;

  // Normalize volume for bubble size
  const maxVol = Math.max(...chartData.map(d => d.volume), 1);

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Therapy Area Analysis</h3>
        <div className="flex gap-1">
          {[true, false].map(top => (
            <button
              key={String(top)}
              onClick={() => setIsTop(top)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
                isTop === top ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
              }`}
            >
              {top ? 'Top' : 'Bottom'}
            </button>
          ))}
        </div>
      </div>

      <ResponsiveContainer width="100%" height={320}>
        <ScatterChart>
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
          <Scatter data={chartData} fill="#0F6FBF">
            {chartData.map((entry, i) => (
              <circle key={i} fill={entry.fill} />
            ))}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
};
