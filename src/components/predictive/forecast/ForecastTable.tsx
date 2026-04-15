import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCompact } from '@/lib/formatters';

interface ForecastTableProps {
  historicalLabels: string[];
  forecastLabels: string[];
  historical: { sales: number; margin: number }[];
  result: { p10: number[]; p50: number[]; p90: number[] };
  metric: 'sales' | 'margin' | 'both';
}

export const ForecastTable = ({ historicalLabels, forecastLabels, historical, result, metric }: ForecastTableProps) => {
  const [expanded, setExpanded] = useState(false);
  const metricKey = metric === 'margin' ? 'margin' : 'sales';

  return (
    <Card>
      <CardHeader className="pb-0">
        <button onClick={() => setExpanded(!expanded)} className="flex w-full items-center justify-between">
          <CardTitle className="text-sm font-medium">Data Table</CardTitle>
          {expanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
        </button>
      </CardHeader>
      {expanded && (
        <CardContent className="pt-3">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border">
                  <th className="py-2 pr-4 text-left font-medium text-muted-foreground">Month</th>
                  <th className="py-2 pr-4 text-right font-medium text-muted-foreground">Actual</th>
                  <th className="py-2 pr-4 text-right font-medium text-muted-foreground">P10</th>
                  <th className="py-2 pr-4 text-right font-medium text-muted-foreground">P50</th>
                  <th className="py-2 text-right font-medium text-muted-foreground">P90</th>
                </tr>
              </thead>
              <tbody>
                {historicalLabels.map((label, i) => (
                  <tr key={`h-${i}`} className="border-b border-border/50">
                    <td className="py-1.5 pr-4 text-foreground">{label}</td>
                    <td className="py-1.5 pr-4 text-right font-mono">{formatCompact(historical[i]?.[metricKey] || 0)}</td>
                    <td className="py-1.5 pr-4 text-right text-muted-foreground">—</td>
                    <td className="py-1.5 pr-4 text-right text-muted-foreground">—</td>
                    <td className="py-1.5 text-right text-muted-foreground">—</td>
                  </tr>
                ))}
                {forecastLabels.map((label, i) => (
                  <tr key={`f-${i}`} className="border-b border-border/50 bg-primary/5">
                    <td className="py-1.5 pr-4 text-foreground">{label} <span className="text-[10px] text-primary">(F)</span></td>
                    <td className="py-1.5 pr-4 text-right text-muted-foreground">—</td>
                    <td className="py-1.5 pr-4 text-right font-mono">{formatCompact(result.p10[i])}</td>
                    <td className="py-1.5 pr-4 text-right font-mono font-medium">{formatCompact(result.p50[i])}</td>
                    <td className="py-1.5 text-right font-mono">{formatCompact(result.p90[i])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      )}
    </Card>
  );
};
