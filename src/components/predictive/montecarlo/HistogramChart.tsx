import { useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MCResult } from '@/lib/montecarlo';
import { formatCompact } from '@/lib/formatters';

interface HistogramChartProps {
  result: MCResult;
  budgetTarget: number | null;
}

const BINS = 40;

export const HistogramChart = ({ result, budgetTarget }: HistogramChartProps) => {
  const [selectedQ, setSelectedQ] = useState(0);

  const histData = useMemo(() => {
    const qData = result.quarterlyData[selectedQ];
    if (!qData) return [];
    const values = qData.values;
    if (!values.length) return [];
    const values = qData.values;
    const min = values[0];
    const max = values[values.length - 1];
    const binWidth = (max - min) / BINS || 1;

    const bins = Array.from({ length: BINS }, (_, i) => ({
      binStart: min + i * binWidth,
      binEnd: min + (i + 1) * binWidth,
      count: 0,
      label: formatCompact(min + (i + 0.5) * binWidth),
    }));

    values.forEach(v => {
      const idx = Math.min(Math.floor((v - min) / binWidth), BINS - 1);
      if (idx >= 0 && idx < BINS) bins[idx].count++;
    });

    return bins;
  }, [qData]);

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium">Distribution — Quarter {selectedQ + 1}</CardTitle>
          <div className="flex gap-1">
            {result.quarterlyData.map((_, i) => (
              <button
                key={i}
                onClick={() => setSelectedQ(i)}
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                  selectedQ === i
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border text-muted-foreground hover:border-primary/30'
                }`}
              >
                Q{i + 1}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={histData} margin={{ top: 10, right: 10, bottom: 10, left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 9 }} interval={Math.floor(BINS / 8)} stroke="hsl(var(--muted-foreground))" />
            <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
            <Tooltip
              formatter={(v: number) => [v, 'Count']}
              contentStyle={{
                backgroundColor: 'hsl(var(--card))',
                border: '1px solid hsl(var(--border))',
                borderRadius: 8,
                fontSize: 12,
              }}
            />
            <Bar dataKey="count" fill="hsl(var(--chart-blue))" opacity={0.7} />

            {/* Percentile lines */}
            <ReferenceLine x={formatCompact(qData.p50)} stroke="hsl(var(--chart-green))" strokeWidth={2} label={{ value: 'P50', position: 'top', fontSize: 9 }} />

            {budgetTarget && budgetTarget > 0 && (
              <ReferenceLine
                x={formatCompact(budgetTarget / result.quarterlyData.length)}
                stroke="hsl(var(--chart-red))"
                strokeDasharray="4 3"
                label={{ value: 'Target', position: 'top', fontSize: 9 }}
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
};
