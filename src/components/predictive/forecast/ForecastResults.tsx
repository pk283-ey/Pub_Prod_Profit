import { useMemo } from 'react';
import { ForecastSettings } from '@/pages/PredictiveEngine';
import { ForecastKPIStrip } from '@/components/predictive/ForecastKPIStrip';
import { ForecastChart } from '@/components/predictive/forecast/ForecastChart';
import { ForecastTable } from '@/components/predictive/forecast/ForecastTable';
import { AIInterpretationCard } from '@/components/predictive/AIInterpretationCard';
import { EmptyState } from '@/components/common/EmptyState';

interface ForecastResultsProps {
  result: any;
  settings: ForecastSettings;
  uploadId: string | null;
}

export const ForecastResults = ({ result, settings, uploadId }: ForecastResultsProps) => {
  if (!result) {
    return (
      <EmptyState
        title="No Forecast Yet"
        message="Configure your parameters and click Run Forecast to generate predictions."
      />
    );
  }

  const { sales, margin, historicalLabels, forecastLabels, historical, metric } = result;

  const activeResult = metric === 'margin' ? margin : sales;
  if (!activeResult) return null;

  const p50Last = activeResult.p50[activeResult.p50.length - 1] || 0;
  const p10Last = activeResult.p10[activeResult.p10.length - 1] || 0;
  const p90Last = activeResult.p90[activeResult.p90.length - 1] || 0;
  const lastActual = historical[historical.length - 1]?.[metric === 'margin' ? 'margin' : 'sales'] || 0;

  const kpis = [
    { label: 'Base (P50)', value: p50Last },
    { label: 'vs Run-Rate', value: p50Last - lastActual },
    { label: 'Upside (P90)', value: p90Last },
    { label: 'Downside (P10)', value: p10Last },
  ];

  const dataContext = `Forecast ${settings.horizon} months. P50 final: ${p50Last.toFixed(0)}, P10: ${p10Last.toFixed(0)}, P90: ${p90Last.toFixed(0)}. Last actual: ${lastActual.toFixed(0)}.`;

  return (
    <div className="space-y-4">
      <ForecastKPIStrip kpis={kpis} />

      <ForecastChart
        historicalLabels={historicalLabels}
        forecastLabels={forecastLabels}
        historical={historical}
        salesResult={sales}
        marginResult={margin}
        metric={metric}
        bands={settings.bands}
      />

      <ForecastTable
        historicalLabels={historicalLabels}
        forecastLabels={forecastLabels}
        historical={historical}
        result={activeResult}
        metric={metric}
      />

      <AIInterpretationCard
        prompt={`Interpret this Holt-Winters time-series forecast for ${settings.scopeCol === 'total' ? 'total portfolio' : settings.scopeVals.join(', ')}. ${dataContext} Provide a concise business interpretation with key takeaways.`}
        uploadId={uploadId}
        dataContext={dataContext}
      />
    </div>
  );
};
