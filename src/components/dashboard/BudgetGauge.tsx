import { useMemo, useState } from 'react';
import { ProductRow } from '@/lib/types';
import { formatMoney, formatPct } from '@/lib/formatters';

interface BudgetGaugeProps {
  allData: ProductRow[];
  fiscalYear: number | null;
  currentMonth: string | null;
}

export const BudgetGauge = ({ allData, fiscalYear, currentMonth }: BudgetGaugeProps) => {
  const [mode, setMode] = useState<'sales' | 'margin'>('sales');

  const { actual, budget, pct } = useMemo(() => {
    const yearData = allData.filter(r => !fiscalYear || r.fiscal_year === fiscalYear);
    const actualsRows = yearData.filter(r => r.scenario === 'Actuals' || r.scenario === 'Latest Estimate');
    const budgetRows = yearData.filter(r => r.scenario === 'Budgeted');

    const field = mode;
    const actual = actualsRows.reduce((s, r) => s + (r[field] || 0), 0);
    const budget = budgetRows.reduce((s, r) => s + (r[field] || 0), 0);
    const pct = budget ? (actual / budget) * 100 : 0;

    return { actual, budget, pct };
  }, [allData, fiscalYear, mode]);

  const achieved = pct >= 100;
  const arcColor = achieved ? '#10B981' : '#0F6FBF';
  const angle = Math.min(pct / 100, 1.2) * 180; // cap at 120%

  // SVG arc
  const cx = 120, cy = 110, r = 80;
  const startAngle = 180;
  const endAngle = 180 - angle;
  const startRad = (startAngle * Math.PI) / 180;
  const endRad = (endAngle * Math.PI) / 180;
  const x1 = cx + r * Math.cos(startRad);
  const y1 = cy - r * Math.sin(startRad);
  const x2 = cx + r * Math.cos(endRad);
  const y2 = cy - r * Math.sin(endRad);
  const largeArc = angle > 180 ? 1 : 0;

  // Background arc (full semi)
  const bgEndRad = (0 * Math.PI) / 180;
  const bx2 = cx + r * Math.cos(bgEndRad);
  const by2 = cy - r * Math.sin(bgEndRad);

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Actuals/LE vs Budget</h3>
          <p className="text-[11px] text-muted-foreground">
            {fiscalYear ? `FY${fiscalYear}` : ''}{currentMonth ? ` — ${currentMonth}` : ''}
          </p>
        </div>
        <div className="flex gap-1">
          {(['sales', 'margin'] as const).map(m => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
                mode === m ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
              }`}
            >
              {m === 'sales' ? 'Sales' : 'Margin'}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col items-center">
        <svg width={240} height={140} viewBox="0 0 240 140">
          {/* Background arc */}
          <path
            d={`M ${x1} ${y1} A ${r} ${r} 0 1 1 ${bx2} ${by2}`}
            fill="none"
            stroke="hsl(214,32%,91%)"
            strokeWidth={18}
            strokeLinecap="round"
          />
          {/* Value arc */}
          {angle > 0 && (
            <path
              d={`M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`}
              fill="none"
              stroke={arcColor}
              strokeWidth={18}
              strokeLinecap="round"
            />
          )}
          {/* Center text */}
          <text x={cx} y={cy - 5} textAnchor="middle" className="font-mono text-xl font-semibold" fill="currentColor">
            {formatMoney(actual)}
          </text>
        </svg>

        <div className="flex items-center gap-4 text-sm">
          <span className="text-muted-foreground">Budget: <span className="font-mono font-medium text-foreground">{formatMoney(budget)}</span></span>
          <span className="text-muted-foreground">Achievement: <span className={`font-mono font-medium ${achieved ? 'text-success' : 'text-foreground'}`}>{formatPct(pct)}</span></span>
        </div>
        {achieved && (
          <p className="mt-1 text-sm font-medium text-success">✓ Budget Achieved</p>
        )}
      </div>
    </div>
  );
};
