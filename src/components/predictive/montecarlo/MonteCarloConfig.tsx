import { useState, useMemo, useCallback } from 'react';
import { ProductRow } from '@/lib/types';
import { MonteCarloSettings } from '@/pages/PredictiveEngine';
import { runMonteCarlo } from '@/lib/montecarlo';
import Papa from 'papaparse';
import { Download, Play, Settings2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';

interface MonteCarloConfigProps {
  settings: MonteCarloSettings;
  onChange: (s: MonteCarloSettings) => void;
  scopeOptions: Record<string, string[]>;
  data: ProductRow[];
  uploadId: string | null;
  onResult: (r: any) => void;
}

export const MonteCarloConfig = ({ settings, onChange, scopeOptions, data, uploadId, onResult }: MonteCarloConfigProps) => {
  const [running, setRunning] = useState(false);

  const baseRevenue = useMemo(() => {
    let filtered = data.filter(r => r.scenario === 'Actuals');
    if (settings.scopeCol !== 'total' && settings.scopeVal) {
      filtered = filtered.filter(r => {
        const val = r[settings.scopeCol as keyof ProductRow] as string;
        return val === settings.scopeVal;
      });
    }
    // Latest quarter average as quarterly base
    const totalSales = filtered.reduce((s, r) => s + (r.sales || 0), 0);
    const quarters = new Set(filtered.map(r => `${r.fiscal_year}-${r.fiscal_quarter}`));
    return quarters.size > 0 ? totalSales / quarters.size : totalSales;
  }, [data, settings.scopeCol, settings.scopeVal]);

  // Auto-populate budget from Budgeted scenario
  const autoBudget = useMemo(() => {
    let filtered = data.filter(r => r.scenario === 'Budgeted');
    if (settings.scopeCol !== 'total' && settings.scopeVal) {
      filtered = filtered.filter(r => {
        const val = r[settings.scopeCol as keyof ProductRow] as string;
        return val === settings.scopeVal;
      });
    }
    return filtered.reduce((s, r) => s + (r.sales || 0), 0);
  }, [data, settings.scopeCol, settings.scopeVal]);

  const runSimulation = useCallback(() => {
    setRunning(true);
    setTimeout(() => {
      const result = runMonteCarlo({
        baseRevenue,
        quarters: settings.quarters,
        iterations: settings.iterations,
        priceErosion: settings.priceErosion,
        volumeGrowth: settings.volumeGrowth,
        launchRampUp: settings.launchRampUp,
      }, settings.budgetTarget ?? (autoBudget || null));
      onResult(result);
      setRunning(false);
    }, 800);
  }, [baseRevenue, settings, autoBudget, onResult]);

  const exportCSV = () => {
    const rows = [{ note: 'Run simulation first' }];
    const csv = Papa.unparse(rows);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'montecarlo_export.csv';
    a.click();
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Settings2 className="h-4 w-4" />
          Simulation Configuration
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Scope */}
        <div>
          <label className="text-xs font-medium text-muted-foreground">Scope</label>
          <select
            value={settings.scopeCol}
            onChange={e => onChange({ ...settings, scopeCol: e.target.value, scopeVal: '' })}
            className="mt-1 w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm"
          >
            <option value="total">Total</option>
            <option value="therapy_area">Therapy Area</option>
            <option value="product_group">Product Group</option>
            <option value="dosage_form">Dosage Form</option>
          </select>
        </div>

        {settings.scopeCol !== 'total' && (
          <div>
            <label className="text-xs font-medium text-muted-foreground">Segment</label>
            <select
              value={settings.scopeVal}
              onChange={e => onChange({ ...settings, scopeVal: e.target.value })}
              className="mt-1 w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm"
            >
              <option value="">Select...</option>
              {(scopeOptions[settings.scopeCol] || []).map(opt => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>
        )}

        {/* Quarters & Iterations */}
        <div>
          <label className="text-xs font-medium text-muted-foreground">Quarters: {settings.quarters}</label>
          <Slider
            value={[settings.quarters]}
            onValueChange={([v]) => onChange({ ...settings, quarters: v })}
            min={4}
            max={8}
            step={1}
            className="mt-2"
          />
        </div>

        <div>
          <label className="text-xs font-medium text-muted-foreground">Iterations</label>
          <div className="mt-1 flex gap-2">
            {[1000, 5000, 10000].map(n => (
              <button
                key={n}
                onClick={() => onChange({ ...settings, iterations: n })}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  settings.iterations === n
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border text-muted-foreground hover:border-primary/30'
                }`}
              >
                {n >= 1000 ? `${n / 1000}K` : n}
              </button>
            ))}
          </div>
        </div>

        {/* Price Erosion */}
        <div className="space-y-2 border-t border-border pt-3">
          <div className="text-xs font-medium text-muted-foreground">Price Erosion (Triangular)</div>
          <div>
            <label className="text-[11px] text-muted-foreground">Min: {(settings.priceErosion.min * 100).toFixed(1)}%</label>
            <Slider
              value={[settings.priceErosion.min * 100]}
              onValueChange={([v]) => onChange({ ...settings, priceErosion: { ...settings.priceErosion, min: v / 100 } })}
              min={-15}
              max={0}
              step={0.5}
              className="mt-1"
            />
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground">Mode: {(settings.priceErosion.mode * 100).toFixed(1)}%</label>
            <Slider
              value={[settings.priceErosion.mode * 100]}
              onValueChange={([v]) => onChange({ ...settings, priceErosion: { ...settings.priceErosion, mode: v / 100 } })}
              min={-10}
              max={5}
              step={0.5}
              className="mt-1"
            />
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground">Max: {(settings.priceErosion.max * 100).toFixed(1)}%</label>
            <Slider
              value={[settings.priceErosion.max * 100]}
              onValueChange={([v]) => onChange({ ...settings, priceErosion: { ...settings.priceErosion, max: v / 100 } })}
              min={-5}
              max={10}
              step={0.5}
              className="mt-1"
            />
          </div>
          {/* Inline triangular preview */}
          <svg viewBox="0 0 100 40" className="h-8 w-full text-primary">
            <polygon
              points={`${((settings.priceErosion.min + 0.15) / 0.25) * 100},38 ${((settings.priceErosion.mode + 0.15) / 0.25) * 100},4 ${((settings.priceErosion.max + 0.15) / 0.25) * 100},38`}
              fill="currentColor"
              opacity="0.15"
              stroke="currentColor"
              strokeWidth="0.5"
            />
          </svg>
        </div>

        {/* Volume Growth */}
        <div className="space-y-2 border-t border-border pt-3">
          <div className="text-xs font-medium text-muted-foreground">Volume Growth (Normal)</div>
          <div>
            <label className="text-[11px] text-muted-foreground">Mean: {(settings.volumeGrowth.mean * 100).toFixed(1)}%</label>
            <Slider
              value={[settings.volumeGrowth.mean * 100]}
              onValueChange={([v]) => onChange({ ...settings, volumeGrowth: { ...settings.volumeGrowth, mean: v / 100 } })}
              min={-10}
              max={20}
              step={0.5}
              className="mt-1"
            />
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground">Std Dev: {(settings.volumeGrowth.std * 100).toFixed(1)}%</label>
            <Slider
              value={[settings.volumeGrowth.std * 100]}
              onValueChange={([v]) => onChange({ ...settings, volumeGrowth: { ...settings.volumeGrowth, std: v / 100 } })}
              min={0.5}
              max={10}
              step={0.5}
              className="mt-1"
            />
          </div>
        </div>

        {/* Launch Ramp-up */}
        <div className="space-y-2 border-t border-border pt-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">New Launch Ramp-up</span>
            <Switch
              checked={settings.launchRampUp.enabled}
              onCheckedChange={v => onChange({ ...settings, launchRampUp: { ...settings.launchRampUp, enabled: v } })}
            />
          </div>
          {settings.launchRampUp.enabled && (
            <>
              <div>
                <label className="text-[11px] text-muted-foreground">Min: {(settings.launchRampUp.min * 100).toFixed(0)}%</label>
                <Slider
                  value={[settings.launchRampUp.min * 100]}
                  onValueChange={([v]) => onChange({ ...settings, launchRampUp: { ...settings.launchRampUp, min: v / 100 } })}
                  min={0}
                  max={20}
                  step={1}
                  className="mt-1"
                />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground">Max: {(settings.launchRampUp.max * 100).toFixed(0)}%</label>
                <Slider
                  value={[settings.launchRampUp.max * 100]}
                  onValueChange={([v]) => onChange({ ...settings, launchRampUp: { ...settings.launchRampUp, max: v / 100 } })}
                  min={5}
                  max={50}
                  step={1}
                  className="mt-1"
                />
              </div>
            </>
          )}
        </div>

        {/* Budget Target */}
        <div className="border-t border-border pt-3">
          <label className="text-xs font-medium text-muted-foreground">Budget/Guidance Target</label>
          <div className="mt-1 flex items-center gap-2">
            <input
              type="number"
              value={settings.budgetTarget ?? (autoBudget || '')}
              onChange={e => onChange({ ...settings, budgetTarget: e.target.value ? Number(e.target.value) : null })}
              placeholder={autoBudget ? autoBudget.toFixed(0) : 'Enter target'}
              className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm"
            />
          </div>
          {autoBudget > 0 && (
            <p className="mt-1 text-[10px] text-muted-foreground">Auto from Budgeted scenario: {autoBudget.toFixed(0)}</p>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-2">
          <button
            onClick={runSimulation}
            disabled={running}
            className="flex flex-1 items-center justify-center gap-2 rounded-md bg-primary py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {running ? 'Simulating...' : 'Run Simulation'}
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
