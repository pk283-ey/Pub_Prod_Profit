import { useState, useMemo, useCallback } from 'react';
import { ProductRow } from '@/lib/types';
import { ForecastSettings } from '@/pages/PredictiveEngine';
import { holtwinters } from '@/lib/holtwinters';
import { FISCAL_MONTH_ORDER } from '@/lib/fiscalMonth';
import Papa from 'papaparse';
import { Download, Play, Settings2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';

interface ForecastConfigProps {
  settings: ForecastSettings;
  onChange: (s: ForecastSettings) => void;
  scopeOptions: Record<string, string[]>;
  data: ProductRow[];
  uploadId: string | null;
  onResult: (r: any) => void;
}

export const ForecastConfig = ({ settings, onChange, scopeOptions, data, uploadId, onResult }: ForecastConfigProps) => {
  const [running, setRunning] = useState(false);

  // Scenario sliders
  const [betaOverride, setBetaOverride] = useState<number | undefined>(undefined);
  const [gammaOverride, setGammaOverride] = useState<number | undefined>(undefined);
  const [growthOverride, setGrowthOverride] = useState(0);

  const actualsData = useMemo(() => {
    return data.filter(r => r.scenario === 'Actuals');
  }, [data]);

  const trainingMonths = useMemo(() => {
    const months = new Set(actualsData.map(r => `${r.fiscal_year}-${r.month_name}`));
    return months.size;
  }, [actualsData]);

  const runForecast = useCallback(() => {
    setRunning(true);
    setTimeout(() => {
      // Aggregate actuals by month
      let filtered = actualsData;
      if (settings.scopeCol !== 'total' && settings.scopeVals.length > 0) {
        filtered = filtered.filter(r => {
          const val = r[settings.scopeCol as keyof ProductRow] as string;
          return settings.scopeVals.includes(val);
        });
      }

      // Group by fiscal year + month
      const monthMap = new Map<string, { sales: number; margin: number; fy: number; mn: number }>();
      filtered.forEach(r => {
        const key = `${r.fiscal_year}-${r.month_num}`;
        const existing = monthMap.get(key) || { sales: 0, margin: 0, fy: r.fiscal_year || 0, mn: r.month_num || 0 };
        existing.sales += r.sales || 0;
        existing.margin += r.margin || 0;
        monthMap.set(key, existing);
      });

      // Sort by time
      const sorted = [...monthMap.values()].sort((a, b) => a.fy === b.fy ? a.mn - b.mn : a.fy - b.fy);
      const salesValues = sorted.map(s => s.sales);
      const marginValues = sorted.map(s => s.margin);

      const salesResult = holtwinters(salesValues, settings.horizon, {
        betaOverride,
        gammaOverride,
        growthOverride,
      });

      const marginResult = settings.metric !== 'sales'
        ? holtwinters(marginValues, settings.horizon, { betaOverride, gammaOverride, growthOverride })
        : null;

      // Build forecast month labels
      const lastMonth = sorted[sorted.length - 1];
      const forecastLabels: string[] = [];
      if (lastMonth) {
        let currentMonthIdx = FISCAL_MONTH_ORDER.indexOf(
          FISCAL_MONTH_ORDER.find((_, i) => {
            // month_num to fiscal month
            const fiscalIdx = (lastMonth.mn + 9) % 12; // Apr=0
            return i === fiscalIdx;
          }) || 'Apr'
        );
        for (let i = 0; i < settings.horizon; i++) {
          currentMonthIdx = (currentMonthIdx + 1) % 12;
          forecastLabels.push(FISCAL_MONTH_ORDER[currentMonthIdx]);
        }
      }

      const historicalLabels = sorted.map(s => {
        const fiscalIdx = (s.mn + 9) % 12;
        return FISCAL_MONTH_ORDER[fiscalIdx] || `M${s.mn}`;
      });

      onResult({
        historical: sorted,
        historicalLabels,
        forecastLabels,
        sales: salesResult,
        margin: marginResult,
        metric: settings.metric,
      });
      setRunning(false);
    }, 800);
  }, [actualsData, settings, betaOverride, gammaOverride, growthOverride, onResult]);

  const exportCSV = () => {
    // Simple export of current result data
    const rows = [{ note: 'Use Run Forecast to generate data, then export' }];
    const csv = Papa.unparse(rows);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'forecast_export.csv';
    a.click();
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Settings2 className="h-4 w-4" />
          Forecast Configuration
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Scope */}
        <div>
          <label className="text-xs font-medium text-muted-foreground">Forecast By</label>
          <select
            value={settings.scopeCol}
            onChange={e => onChange({ ...settings, scopeCol: e.target.value, scopeVals: [] })}
            className="mt-1 w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm"
          >
            <option value="total">Total (All Data)</option>
            <option value="therapy_area">Therapy Area</option>
            <option value="product_group">Product Group</option>
            <option value="dosage_form">Dosage Form</option>
            <option value="brand_group">Brand Group</option>
          </select>
        </div>

        {settings.scopeCol !== 'total' && (
          <div>
            <label className="text-xs font-medium text-muted-foreground">Select Segments</label>
            <div className="mt-1 max-h-32 overflow-y-auto space-y-1">
              {(scopeOptions[settings.scopeCol] || []).map(opt => (
                <label key={opt} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={settings.scopeVals.includes(opt)}
                    onChange={() => {
                      const next = settings.scopeVals.includes(opt)
                        ? settings.scopeVals.filter(v => v !== opt)
                        : [...settings.scopeVals, opt];
                      onChange({ ...settings, scopeVals: next });
                    }}
                    className="rounded border-border"
                  />
                  {opt}
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Metric */}
        <div>
          <label className="text-xs font-medium text-muted-foreground">Metric</label>
          <div className="mt-1 flex gap-2">
            {(['sales', 'margin', 'both'] as const).map(m => (
              <button
                key={m}
                onClick={() => onChange({ ...settings, metric: m })}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  settings.metric === m
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border text-muted-foreground hover:border-primary/30'
                }`}
              >
                {m === 'both' ? 'Both' : m.charAt(0).toUpperCase() + m.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Horizon */}
        <div>
          <label className="text-xs font-medium text-muted-foreground">Forecast Horizon: {settings.horizon} months</label>
          <Slider
            value={[settings.horizon]}
            onValueChange={([v]) => onChange({ ...settings, horizon: v })}
            min={3}
            max={12}
            step={1}
            className="mt-2"
          />
        </div>

        {/* Bands */}
        <div>
          <label className="text-xs font-medium text-muted-foreground">Confidence Bands</label>
          <div className="mt-1 flex gap-3">
            {(['p10', 'p50', 'p90'] as const).map(band => (
              <label key={band} className="flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={settings.bands[band]}
                  onChange={() => onChange({ ...settings, bands: { ...settings.bands, [band]: !settings.bands[band] } })}
                  className="rounded border-border"
                />
                {band.toUpperCase()}
              </label>
            ))}
          </div>
        </div>

        {/* Training info */}
        <div className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          Training data: {trainingMonths} months of actuals
          {trainingMonths < 12 && <span className="text-warning"> (recommend ≥12 months)</span>}
        </div>

        {/* Scenario Sliders */}
        <div className="space-y-3 border-t border-border pt-3">
          <div className="text-xs font-medium text-muted-foreground">What-If Scenarios</div>
          <div>
            <label className="text-[11px] text-muted-foreground">Growth Override: {growthOverride}%</label>
            <Slider
              value={[growthOverride]}
              onValueChange={([v]) => setGrowthOverride(v)}
              min={-20}
              max={20}
              step={1}
              className="mt-1"
            />
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground">Trend Sensitivity (β): {betaOverride?.toFixed(2) || 'Auto'}</label>
            <Slider
              value={[betaOverride ?? 0.05]}
              onValueChange={([v]) => setBetaOverride(v)}
              min={0.01}
              max={0.5}
              step={0.01}
              className="mt-1"
            />
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground">Seasonal Sensitivity (γ): {gammaOverride?.toFixed(2) || 'Auto'}</label>
            <Slider
              value={[gammaOverride ?? 0.3]}
              onValueChange={([v]) => setGammaOverride(v)}
              min={0.01}
              max={0.9}
              step={0.01}
              className="mt-1"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-2">
          <button
            onClick={runForecast}
            disabled={running}
            className="flex flex-1 items-center justify-center gap-2 rounded-md bg-primary py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {running ? 'Running...' : 'Run Forecast'}
          </button>
          <button
            onClick={exportCSV}
            className="flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm text-muted-foreground hover:bg-muted"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>
      </CardContent>
    </Card>
  );
};
