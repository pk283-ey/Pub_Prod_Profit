import {
  ComposedChart, Line, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Legend,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCompact } from '@/lib/formatters';

interface ForecastChartProps {
  historicalLabels: string[];
  forecastLabels: string[];
  historical: { sales: number; margin: number }[];
  salesResult: { p10: number[]; p50: number[]; p90: number[] } | null;
  marginResult: { p10: number[]; p50: number[]; p90: number[] } | null;
  metric: 'sales' | 'margin' | 'both';
  bands: { p10: boolean; p50: boolean; p90: boolean };
}

export const ForecastChart = ({
  historicalLabels, forecastLabels, historical, salesResult, marginResult, metric, bands,
}: ForecastChartProps) => {
  if (!salesResult && !marginResult) return null;

  const activeResult = metric === 'margin' ? marginResult : salesResult;
  if (!activeResult) return null;

  const metricKey = metric === 'margin' ? 'margin' : 'sales';

  // Build chart data
  const chartData = [
    ...historicalLabels.map((label, i) => ({
      name: label,
      actual: historical[i]?.[metricKey] || 0,
      type: 'historical' as const,
    })),
    ...forecastLabels.map((label, i) => ({
      name: label,
      p50: activeResult.p50[i],
      p10: activeResult.p10[i],
      p90: activeResult.p90[i],
      bandRange: [activeResult.p10[i], activeResult.p90[i]] as [number, number],
      type: 'forecast' as const,
    })),
  ];

  // Add last actual point as first forecast point for continuity
  if (historical.length > 0) {
    const lastActual = historical[historical.length - 1]?.[metricKey] || 0;
    const bridgePoint = {
      name: historicalLabels[historicalLabels.length - 1],
      actual: lastActual,
      p50: lastActual,
      p10: lastActual,
      p90: lastActual,
      bandRange: [lastActual, lastActual] as [number, number],
      type: 'bridge' as const,
    };
    // Insert bridge before forecast data
    const histLen = historicalLabels.length;
    chartData.splice(histLen, 0, bridgePoint as any);
  }

  const forecastStartIdx = historicalLabels.length;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">
          {metric === 'both' ? 'Sales' : metric.charAt(0).toUpperCase() + metric.slice(1)} Forecast
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={360}>
          <ComposedChart data={chartData} margin={{ top: 10, right: 20, bottom: 10, left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
            <YAxis tickFormatter={v => formatCompact(v)} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
            <Tooltip
              formatter={(v: unknown) => Array.isArray(v) ? `${formatCompact(v[0])} – ${formatCompact(v[1])}` : formatCompact(v)}
              contentStyle={{
                backgroundColor: 'hsl(var(--card))',
                border: '1px solid hsl(var(--border))',
                borderRadius: 8,
                fontSize: 12,
              }}
            />
            <Legend />

            {/* P10-P90 band */}
            {bands.p10 && bands.p90 && (
              <Area
                dataKey="bandRange"
                fill="hsl(var(--chart-blue) / 0.15)"
                stroke="none"
                name="P10–P90 Band"
                type="monotone"
              />
            )}

            {/* Historical line */}
            <Line
              dataKey="actual"
              stroke="hsl(var(--chart-blue))"
              strokeWidth={2}
              dot={{ r: 3 }}
              name="Actual"
              type="monotone"
              connectNulls={false}
            />

            {/* P50 forecast */}
            {bands.p50 && (
              <Line
                dataKey="p50"
                stroke="hsl(var(--chart-blue))"
                strokeWidth={2}
                strokeDasharray="6 3"
                dot={{ r: 3 }}
                name="Forecast (P50)"
                type="monotone"
              />
            )}

            {/* Reference line at forecast start */}
            <ReferenceLine
              x={historicalLabels[historicalLabels.length - 1]}
              stroke="hsl(var(--muted-foreground))"
              strokeDasharray="4 4"
              label={{ value: 'Forecast →', position: 'top', fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
};
