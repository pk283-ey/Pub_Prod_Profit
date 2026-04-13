import { useMemo, useState } from 'react';
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { ProductRow } from '@/lib/types';
import { formatAxis, formatMoney, formatPct } from '@/lib/formatters';
import { EmptyState } from '@/components/common/EmptyState';

const DIMENSIONS = [
  { key: 'dosage_form', label: 'Dosage Form' },
  { key: 'platform', label: 'Platform' },
  { key: 'npl_inline', label: 'NPL/Inline' },
  { key: 'division', label: 'Division' },
  { key: 'therapy_area', label: 'Therapy Area' },
  { key: 'product_group', label: 'Product Group' },
] as const;

interface TopBottomNChartProps {
  data: ProductRow[];
  filters: { scenarios: string[]; fiscalYear: number | null; sbu: string[] };
}

export const TopBottomNChart = ({ data, filters }: TopBottomNChartProps) => {
  const [dimension, setDimension] = useState<string>('therapy_area');
  const [n, setN] = useState(8);
  const [isTop, setIsTop] = useState(true);

  const chartData = useMemo(() => {
    const map = new Map<string, { sales: number; margin: number }>();
    data.forEach(r => {
      const key = (r as any)[dimension] || 'Unknown';
      const ex = map.get(key) || { sales: 0, margin: 0 };
      ex.sales += r.sales || 0;
      ex.margin += r.margin || 0;
      map.set(key, ex);
    });

    const arr = Array.from(map.entries())
      .map(([name, v]) => ({
        name,
        sales: v.sales,
        margin_pct: v.sales ? (v.margin / v.sales) * 100 : 0,
      }))
      .sort((a, b) => isTop ? b.sales - a.sales : a.sales - b.sales)
      .slice(0, n);

    return arr;
  }, [data, dimension, n, isTop]);

  if (!chartData.length) return <EmptyState />;

  const dimLabel = DIMENSIONS.find(d => d.key === dimension)?.label || dimension;
  const scenarioLabel = filters.scenarios.join(', ');

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {isTop ? 'Top' : 'Bottom'} {n} {dimLabel} by Net Sales — {scenarioLabel}{filters.fiscalYear ? ` — FY${filters.fiscalYear}` : ''}
        </h3>
        <div className="flex flex-wrap items-center gap-3">
          {/* Top/Bottom toggle */}
          <button
            onClick={() => setIsTop(!isTop)}
            className="rounded-md border border-border px-3 py-1 text-xs font-medium text-foreground hover:bg-muted"
          >
            {isTop ? '▲ Top' : '▼ Bottom'}
          </button>

          {/* Dimension pills */}
          <div className="flex gap-1">
            {DIMENSIONS.map(d => (
              <button
                key={d.key}
                onClick={() => setDimension(d.key)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
                  dimension === d.key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          {/* N slider */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">N:</span>
            <input
              type="range"
              min={5}
              max={20}
              value={n}
              onChange={e => setN(Number(e.target.value))}
              className="w-20"
            />
            <span className="font-mono text-xs text-foreground">{n}</span>
          </div>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={350}>
        <ComposedChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,32%,91%)" />
          <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-45} textAnchor="end" height={80} stroke="hsl(215,16%,47%)" />
          <YAxis yAxisId="left" tickFormatter={formatAxis} tick={{ fontSize: 12 }} stroke="hsl(215,16%,47%)" />
          <YAxis yAxisId="right" orientation="right" tickFormatter={(v: number) => `${v.toFixed(0)}%`} tick={{ fontSize: 12 }} stroke="hsl(215,16%,47%)" />
          <Tooltip formatter={(v: number, name: string) => name === 'Net Sales' ? formatMoney(v) : formatPct(v)} />
          <Bar yAxisId="left" dataKey="sales" fill="#0F6FBF" radius={[4, 4, 0, 0]} name="Net Sales" />
          <Line yAxisId="right" type="monotone" dataKey="margin_pct" stroke="#10B981" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 4, fill: '#10B981' }} name="Margin %" />
          <Legend />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
};
