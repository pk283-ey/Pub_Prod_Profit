import { MonteCarloSettings } from '@/pages/PredictiveEngine';
import { MCResult } from '@/lib/montecarlo';
import { ForecastKPIStrip } from '@/components/predictive/ForecastKPIStrip';
import { FanChart } from '@/components/predictive/montecarlo/FanChart';
import { HistogramChart } from '@/components/predictive/montecarlo/HistogramChart';
import { SensitivityTable } from '@/components/predictive/montecarlo/SensitivityTable';
import { AIInterpretationCard } from '@/components/predictive/AIInterpretationCard';
import { EmptyState } from '@/components/common/EmptyState';

interface MonteCarloResultsProps {
  result: MCResult | null;
  settings: MonteCarloSettings;
  uploadId: string | null;
}

export const MonteCarloResults = ({ result, settings, uploadId }: MonteCarloResultsProps) => {
  if (!result) {
    return (
      <EmptyState
        title="No Simulation Yet"
        message="Configure your parameters and click Run Simulation to generate probability analysis."
      />
    );
  }

  const kpis = [
    { label: 'Mean Revenue', value: result.overall.mean },
    { label: 'P5–P95 Range', value: result.overall.p95 - result.overall.p5 },
    { label: 'Prob of Hitting Guidance', value: result.overall.probHitTarget, prefix: '' },
    { label: 'Target', value: settings.budgetTarget || 0 },
  ];

  const dataContext = `Monte Carlo ${settings.iterations} iterations over ${settings.quarters} quarters. Mean: ${result.overall.mean.toFixed(0)}, P5: ${result.overall.p5.toFixed(0)}, P95: ${result.overall.p95.toFixed(0)}, Prob hit target: ${result.overall.probHitTarget.toFixed(1)}%.`;

  return (
    <div className="space-y-4">
      <ForecastKPIStrip kpis={kpis} />

      <FanChart result={result} budgetTarget={settings.budgetTarget} />

      <HistogramChart result={result} budgetTarget={settings.budgetTarget} />

      <SensitivityTable settings={settings} />

      <AIInterpretationCard
        prompt={`Interpret this Monte Carlo simulation for ${settings.scopeCol === 'total' ? 'total portfolio' : settings.scopeVal}. ${dataContext} Provide business-focused interpretation with risk assessment.`}
        uploadId={uploadId}
        dataContext={dataContext}
      />
    </div>
  );
};
