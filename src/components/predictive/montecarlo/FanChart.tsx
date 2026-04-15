import {
  ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Legend,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MCResult } from '@/lib/montecarlo';
import { formatCompact } from '@/lib/formatters';

interface FanChartProps {
  result: MCResult;
  budgetTarget: number | null;
}

export const FanChart = ({ result, budgetTarget }: FanChartProps) => {
  const chartData = result.quarterlyData.map(q => ({
    name: `Q${q.quarter}`,
    p5: q.p5,
    p25: q.p25,
    p50: q.p50,
    p75: q.p75,
    p95: q.p95,
    mean: q.mean,
    outerBand: [q.p5, q.p95] as [number, number],
    innerBand: [q.p25, q.p75] as [number, number],
  }));

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Revenue Fan Chart</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={360}>
          <ComposedChart data={chartData} margin={{ top: 10, right: 20, bottom: 10, left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
            <YAxis tickFormatter={v => formatCompact(v)} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
            <Tooltip
              formatter={(v: number) => formatCompact(v)}
              contentStyle={{
                backgroundColor: 'hsl(var(--card))',
                border: '1px solid hsl(var(--border))',
                borderRadius: 8,
                fontSize: 12,
              }}
            />
            <Legend />

            {/* P5-P95 outer band */}
            <Area dataKey="p95" fill="hsl(var(--chart-blue) / 0.08)" stroke="none" name="P95" type="monotone" />
            <Area dataKey="p5" fill="hsl(var(--card))" stroke="none" name="P5" type="monotone" />

            {/* P25-P75 inner band */}
            <Area dataKey="p75" fill="hsl(var(--chart-blue) / 0.2)" stroke="none" name="P75" type="monotone" />
            <Area dataKey="p25" fill="hsl(var(--card))" stroke="none" name="P25" type="monotone" />

            {/* Median line */}
            <Line dataKey="p50" stroke="hsl(var(--chart-blue))" strokeWidth={2} dot={{ r: 4 }} name="Median (P50)" type="monotone" />

            {/* Mean line */}
            <Line dataKey="mean" stroke="hsl(var(--chart-green))" strokeWidth={1.5} strokeDasharray="4 3" dot={false} name="Mean" type="monotone" />

            {/* Budget target */}
            {budgetTarget && budgetTarget > 0 && (
              <ReferenceLine
                y={budgetTarget / result.quarterlyData.length}
                stroke="hsl(var(--chart-red))"
                strokeDasharray="6 3"
                label={{ value: 'Target', position: 'right', fontSize: 10, fill: 'hsl(var(--chart-red))' }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
};
