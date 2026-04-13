import { formatMoney, formatPct } from '@/lib/formatters';

interface KPICardsProps {
  totalSales: number;
  totalMargin: number;
  marginPct: number;
  topTherapyArea: string;
  topProductGroup: string;
  topBrand: string;
}

const cards = [
  { key: 'sales', label: 'NET SALES', borderColor: '#0F6FBF', sub: 'Filtered total' },
  { key: 'margin', label: 'MARGIN', borderColor: '#0F6FBF', sub: 'Filtered total' },
  { key: 'marginPct', label: 'MARGIN %', borderColor: '#10B981', sub: 'Weighted average' },
  { key: 'topTherapy', label: 'TOP THERAPY AREA', borderColor: '#F59E0B', sub: 'By net sales' },
  { key: 'topProduct', label: 'TOP PRODUCT GROUP', borderColor: '#8B5CF6', sub: 'By net sales' },
  { key: 'topBrand', label: 'TOP BRAND', borderColor: '#06B6D4', sub: 'By net sales' },
];

export const KPICards = (props: KPICardsProps) => {
  const values: Record<string, string> = {
    sales: formatMoney(props.totalSales),
    margin: formatMoney(props.totalMargin),
    marginPct: formatPct(props.marginPct),
    topTherapy: props.topTherapyArea || '—',
    topProduct: props.topProductGroup || '—',
    topBrand: props.topBrand || '—',
  };

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
      {cards.map(c => (
        <div
          key={c.key}
          className="rounded-xl border border-border bg-card p-4 shadow-sm"
          style={{ borderLeftWidth: 4, borderLeftColor: c.borderColor }}
        >
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{c.label}</p>
          <p className={`mt-2 font-mono text-lg font-semibold text-foreground ${
            ['topTherapy', 'topProduct', 'topBrand'].includes(c.key) ? 'text-sm' : 'text-xl'
          }`}>
            {values[c.key]}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">{c.sub}</p>
        </div>
      ))}
    </div>
  );
};
