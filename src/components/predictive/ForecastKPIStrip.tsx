import { formatCompact } from '@/lib/formatters';

interface KPI {
  label: string;
  value: number;
  color?: string;
  prefix?: string;
}

interface ForecastKPIStripProps {
  kpis: KPI[];
}

export const ForecastKPIStrip = ({ kpis }: ForecastKPIStripProps) => (
  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
    {kpis.map((kpi, i) => (
      <div key={i} className="rounded-lg border border-border bg-card p-3">
        <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{kpi.label}</div>
        <div className="mt-1 font-mono text-lg font-semibold text-foreground">
          {kpi.prefix || ''}{formatCompact(kpi.value)}
        </div>
      </div>
    ))}
  </div>
);
