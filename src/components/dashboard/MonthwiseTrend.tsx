import { useMemo, useState } from 'react';
import {
  ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Legend,
} from 'recharts';
import { ProductRow } from '@/lib/types';
import { sortByFiscalMonth } from '@/lib/fiscalMonth';
import { formatAxis, formatMoney, formatPct } from '@/lib/formatters';
import { EmptyState } from '@/components/common/EmptyState';

const TABS = [
  { key: 'actuals_le', label: 'Actuals / LE' },
  { key: 'budget', label: 'Budget' },
  { key: 'sales_compare', label: 'Sales: A vs B' },
  { key: 'margin_compare', label: 'Margin: A vs B' },
];

interface MonthwiseTrendProps {
  allData: ProductRow[];
  fiscalYear: number | null;
  currentMonth: string | null;
}

export const MonthwiseTrend = ({ allData, fiscalYear, currentMonth }: MonthwiseTrendProps) => {
  const [tab, setTab] = useState('actuals_le');

  const chartData = useMemo(() => {
    const yearData = allData.filter(r => !fiscalYear || r.fiscal_year === fiscalYear);

    if (tab === 'actuals_le') {
      const filtered = yearData.filter(r => r.scenario === 'Actuals' || r.scenario === 'Latest Estimate');
      return aggregateByMonth(filtered);
    }
    if (tab === 'budget') {
      return aggregateByMonth(yearData.filter(r => r.scenario === 'Budgeted'));
    }
    if (tab === 'sales_compare' || tab === 'margin_compare') {
      const actualsMap = aggregateByMonthMap(yearData.filter(r => r.scenario === 'Actuals' || r.scenario === 'Latest Estimate'));
      const budgetMap = aggregateByMonthMap(yearData.filter(r => r.scenario === 'Budgeted'));
      const allMonths = [...new Set([...actualsMap.keys(), ...budgetMap.keys()])];
      const arr = allMonths.map(m => ({
        month_name: m,
        actual_sales: actualsMap.get(m)?.sales || 0,
        actual_margin: actualsMap.get(m)?.margin || 0,
        budget_sales: budgetMap.get(m)?.sales || 0,
        budget_margin: budgetMap.get(m)?.margin || 0,
      }));
      return sortByFiscalMonth(arr);
    }
    return [];
  }, [allData, fiscalYear, tab]);

  if (!chartData.length) return <EmptyState />;

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Monthwise Performance Trend{fiscalYear ? ` : FY${fiscalYear}` : ''}
        </h3>
        <div className="flex gap-1">
          {TABS.map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
                tab === t.key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <ResponsiveContainer width="100%" height={320}>
        {(tab === 'sales_compare' || tab === 'margin_compare') ? (
          <ComposedChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,32%,91%)" />
            <XAxis dataKey="month_name" tick={{ fontSize: 12 }} stroke="hsl(215,16%,47%)" />
            <YAxis tickFormatter={formatAxis} tick={{ fontSize: 12 }} stroke="hsl(215,16%,47%)" />
            <Tooltip formatter={(v: number) => formatMoney(v)} />
            <Line
              type="monotone"
              dataKey={tab === 'sales_compare' ? 'actual_sales' : 'actual_margin'}
              stroke="#0F6FBF"
              strokeWidth={2}
              dot={{ r: 3 }}
              name="Actuals/LE"
            />
            <Line
              type="monotone"
              dataKey={tab === 'sales_compare' ? 'budget_sales' : 'budget_margin'}
              stroke="#94A3B8"
              strokeWidth={2}
              strokeDasharray="5 5"
              dot={{ r: 3 }}
              name="Budget"
            />
            {currentMonth && <ReferenceLine x={currentMonth} stroke="#0F6FBF" strokeDasharray="3 3" label={{ value: 'Current', fill: '#0F6FBF', fontSize: 10 }} />}
            <Legend />
          </ComposedChart>
        ) : (
          <ComposedChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(214,32%,91%)" />
            <XAxis dataKey="month_name" tick={{ fontSize: 12 }} stroke="hsl(215,16%,47%)" />
            <YAxis yAxisId="left" tickFormatter={formatAxis} tick={{ fontSize: 12 }} stroke="hsl(215,16%,47%)" />
            <YAxis yAxisId="right" orientation="right" tickFormatter={formatAxis} tick={{ fontSize: 12 }} stroke="hsl(215,16%,47%)" />
            <Tooltip formatter={(v: number) => formatMoney(v)} />
            <Area yAxisId="left" type="monotone" dataKey="sales" fill="#0F6FBF" fillOpacity={0.15} stroke="#0F6FBF" strokeWidth={2} name="Sales" />
            <Area yAxisId="right" type="monotone" dataKey="margin" fill="#10B981" fillOpacity={0.15} stroke="#10B981" strokeWidth={2} name="Margin" />
            {currentMonth && <ReferenceLine yAxisId="left" x={currentMonth} stroke="#0F6FBF" strokeDasharray="3 3" label={{ value: 'Current', fill: '#0F6FBF', fontSize: 10 }} />}
            <Legend />
          </ComposedChart>
        )}
      </ResponsiveContainer>
    </div>
  );
};

function aggregateByMonth(rows: ProductRow[]) {
  const map = new Map<string, { sales: number; margin: number }>();
  rows.forEach(r => {
    const m = r.month_name || '';
    if (!m) return;
    const ex = map.get(m) || { sales: 0, margin: 0 };
    ex.sales += r.sales || 0;
    ex.margin += r.margin || 0;
    map.set(m, ex);
  });
  return sortByFiscalMonth(
    Array.from(map.entries()).map(([month_name, v]) => ({ month_name, ...v }))
  );
}

function aggregateByMonthMap(rows: ProductRow[]) {
  const map = new Map<string, { sales: number; margin: number }>();
  rows.forEach(r => {
    const m = r.month_name || '';
    if (!m) return;
    const ex = map.get(m) || { sales: 0, margin: 0 };
    ex.sales += r.sales || 0;
    ex.margin += r.margin || 0;
    map.set(m, ex);
  });
  return map;
}
