import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MonteCarloSettings } from '@/pages/PredictiveEngine';

interface SensitivityTableProps {
  settings: MonteCarloSettings;
}

export const SensitivityTable = ({ settings }: SensitivityTableProps) => {
  const factors = [
    {
      factor: 'Price Erosion',
      distribution: 'Triangular',
      params: `Min: ${(settings.priceErosion.min * 100).toFixed(1)}%, Mode: ${(settings.priceErosion.mode * 100).toFixed(1)}%, Max: ${(settings.priceErosion.max * 100).toFixed(1)}%`,
      impact: 'High',
    },
    {
      factor: 'Volume Growth',
      distribution: 'Normal',
      params: `Mean: ${(settings.volumeGrowth.mean * 100).toFixed(1)}%, StdDev: ${(settings.volumeGrowth.std * 100).toFixed(1)}%`,
      impact: 'High',
    },
    {
      factor: 'New Launch Ramp-up',
      distribution: settings.launchRampUp.enabled ? 'Uniform' : 'Disabled',
      params: settings.launchRampUp.enabled
        ? `Min: ${(settings.launchRampUp.min * 100).toFixed(0)}%, Max: ${(settings.launchRampUp.max * 100).toFixed(0)}%`
        : '—',
      impact: settings.launchRampUp.enabled ? 'Medium' : '—',
    },
  ];

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">Input Sensitivity</CardTitle>
      </CardHeader>
      <CardContent>
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border">
              <th className="py-2 pr-4 text-left font-medium text-muted-foreground">Factor</th>
              <th className="py-2 pr-4 text-left font-medium text-muted-foreground">Distribution</th>
              <th className="py-2 pr-4 text-left font-medium text-muted-foreground">Parameters</th>
              <th className="py-2 text-left font-medium text-muted-foreground">Impact</th>
            </tr>
          </thead>
          <tbody>
            {factors.map((f, i) => (
              <tr key={i} className="border-b border-border/50">
                <td className="py-2 pr-4 font-medium text-foreground">{f.factor}</td>
                <td className="py-2 pr-4 text-muted-foreground">{f.distribution}</td>
                <td className="py-2 pr-4 font-mono text-foreground">{f.params}</td>
                <td className="py-2">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    f.impact === 'High' ? 'bg-destructive/10 text-destructive' :
                    f.impact === 'Medium' ? 'bg-warning/10 text-warning' :
                    'text-muted-foreground'
                  }`}>
                    {f.impact}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
};
