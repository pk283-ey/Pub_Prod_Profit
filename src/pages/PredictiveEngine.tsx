import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { ProductRow, Filters } from '@/lib/types';
import { EngineSelector } from '@/components/predictive/EngineSelector';
import { ForecastConfig } from '@/components/predictive/forecast/ForecastConfig';
import { ForecastResults } from '@/components/predictive/forecast/ForecastResults';
import { MonteCarloConfig } from '@/components/predictive/montecarlo/MonteCarloConfig';
import { MonteCarloResults } from '@/components/predictive/montecarlo/MonteCarloResults';

interface ShellContext {
  filteredData: ProductRow[];
  allRawData: ProductRow[];
  filters: Filters;
  filterOptions: {
    therapyAreas: string[];
    sbus: string[];
    fiscalYears: number[];
    scenarios: string[];
    fiscalQuarters: string[];
  };
  uploadId: string | null;
}

export type ForecastSettings = {
  scopeCol: string;
  scopeVals: string[];
  metric: 'sales' | 'margin' | 'both';
  horizon: number;
  seasonality: 'auto' | 'manual';
  bands: { p10: boolean; p50: boolean; p90: boolean };
};

export type MonteCarloSettings = {
  scopeCol: string;
  scopeVal: string;
  quarters: number;
  iterations: number;
  priceErosion: { min: number; mode: number; max: number };
  volumeGrowth: { mean: number; std: number };
  launchRampUp: { enabled: boolean; min: number; max: number };
  budgetTarget: number | null;
};

const PredictiveEngine = () => {
  const { allRawData, filterOptions, uploadId } = useOutletContext<ShellContext>();
  const [engine, setEngine] = useState<'forecast' | 'montecarlo'>('forecast');
  const [forecastSettings, setForecastSettings] = useState<ForecastSettings>({
    scopeCol: 'total',
    scopeVals: [],
    metric: 'sales',
    horizon: 6,
    seasonality: 'auto',
    bands: { p10: true, p50: true, p90: true },
  });
  const [forecastResult, setForecastResult] = useState<any>(null);
  const [mcSettings, setMcSettings] = useState<MonteCarloSettings>({
    scopeCol: 'total',
    scopeVal: '',
    quarters: 4,
    iterations: 5000,
    priceErosion: { min: -0.05, mode: -0.02, max: 0.01 },
    volumeGrowth: { mean: 0.03, std: 0.02 },
    launchRampUp: { enabled: false, min: 0, max: 0.1 },
    budgetTarget: null,
  });
  const [mcResult, setMcResult] = useState<any>(null);

  // Extract scope options for config panels
  const scopeOptions = {
    therapy_area: filterOptions.therapyAreas,
    product_group: [...new Set(allRawData.map(r => r.product_group).filter(Boolean))] as string[],
    dosage_form: [...new Set(allRawData.map(r => r.dosage_form).filter(Boolean))] as string[],
    brand_group: [...new Set(allRawData.map(r => r.brand_group).filter(Boolean))] as string[],
  };

  return (
    <main className="mx-auto max-w-[1440px] space-y-6 px-6 pb-12 pt-4" style={{ marginTop: '10.5rem' }}>
      <EngineSelector engine={engine} onChange={setEngine} />

      {engine === 'forecast' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="sticky top-[10.5rem]">
              <ForecastConfig
                settings={forecastSettings}
                onChange={setForecastSettings}
                scopeOptions={scopeOptions}
                data={allRawData}
                uploadId={uploadId}
                onResult={setForecastResult}
              />
            </div>
          </div>
          <div className="lg:col-span-8">
            <ForecastResults result={forecastResult} settings={forecastSettings} uploadId={uploadId} />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="sticky top-[10.5rem]">
              <MonteCarloConfig
                settings={mcSettings}
                onChange={setMcSettings}
                scopeOptions={scopeOptions}
                data={allRawData}
                uploadId={uploadId}
                onResult={setMcResult}
              />
            </div>
          </div>
          <div className="lg:col-span-8">
            <MonteCarloResults result={mcResult} settings={mcSettings} uploadId={uploadId} />
          </div>
        </div>
      )}
    </main>
  );
};

export default PredictiveEngine;
