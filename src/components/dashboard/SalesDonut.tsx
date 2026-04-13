import { useMemo, useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { ProductRow } from '@/lib/types';
import { formatMoney } from '@/lib/formatters';
import { getDimensionColor } from '@/lib/colorMap';
import { EmptyState } from '@/components/common/EmptyState';

const DIMENSIONS = [
  { key: 'product_group', label: 'Product Group' },
  { key: 'brand_group', label: 'Brand Group' },
  { key: 'dosage_form', label: 'Dosage Form' },
  { key: 'therapy_area', label: 'Therapy Area' },
  { key: 'division', label: 'Division' },
  { key: 'platform', label: 'Platform' },
];

interface SalesDonutProps {
  data: ProductRow[];
}

export const SalesDonut = ({ data }: SalesDonutProps) => {
  const [dimension, setDimension] = useState('product_group');

  const { chartData, total } = useMemo(() => {
    const map = new Map<string, number>();
    data.forEach(r => {
      const key = (r as any)[dimension] || 'Unknown';
      map.set(key, (map.get(key) || 0) + (r.sales || 0));
    });

    const sorted = Array.from(map.entries())
      .map(([name, sales]) => ({ name, sales }))
      .sort((a, b) => b.sales - a.sales);

    const top8 = sorted.slice(0, 8);
    const othersSum = sorted.slice(8).reduce((s, r) => s + r.sales, 0);
    if (othersSum > 0) top8.push({ name: 'Others', sales: othersSum });

    const total = sorted.reduce((s, r) => s + r.sales, 0);

    return {
      chartData: top8.map(d => ({
        ...d,
        share: total ? (d.sales / total) * 100 : 0,
        fill: getDimensionColor(d.name),
      })),
      total,
    };
  }, [data, dimension]);

  if (!chartData.length) return <EmptyState />;

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Sales Contribution</h3>
        <select
          value={dimension}
          onChange={e => setDimension(e.target.value)}
          className="rounded-md border border-border bg-card px-3 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-primary/50"
        >
          {DIMENSIONS.map(d => <option key={d.key} value={d.key}>{d.label}</option>)}
        </select>
      </div>

      <ResponsiveContainer width="100%" height={320}>
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            innerRadius="55%"
            outerRadius="80%"
            dataKey="sales"
            nameKey="name"
            label={({ name, share }) => `${name} ${share.toFixed(1)}%`}
            labelLine
          >
            {chartData.map((entry, i) => (
              <Cell key={i} fill={entry.fill} />
            ))}
          </Pie>
          <Tooltip
            content={({ payload }) => {
              if (!payload?.length) return null;
              const d = payload[0].payload;
              return (
                <div className="rounded-md border border-border bg-card p-3 shadow-lg">
                  <p className="text-sm font-medium">{d.name}</p>
                  <p className="text-xs text-muted-foreground">Sales: <span className="font-mono text-primary">{formatMoney(d.sales)}</span></p>
                  <p className="text-xs text-muted-foreground">Share: <span className="font-mono text-primary">{d.share.toFixed(1)}%</span></p>
                </div>
              );
            }}
          />
          <Legend />
          {/* Center label */}
          <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" className="font-mono text-lg font-semibold" fill="currentColor">
            {formatMoney(total)}
          </text>
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};
