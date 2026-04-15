/**
 * Holt-Winters Triple Exponential Smoothing
 * Supports additive seasonality with ensemble parameter search for confidence bands.
 */

export interface HWPoint {
  month: string;
  fiscalYear: number | null;
  monthNum: number;
  value: number;
  forecast?: boolean;
}

export interface HWResult {
  historical: HWPoint[];
  forecast: HWPoint[];
  p10: number[];
  p50: number[];
  p90: number[];
}

interface HWParams {
  alpha: number; // level
  beta: number;  // trend
  gamma: number; // seasonal
}

const SEASON_LENGTH = 12;

function holtWintersCore(
  data: number[],
  horizon: number,
  params: HWParams
): number[] {
  const { alpha, beta, gamma } = params;
  const n = data.length;
  if (n < SEASON_LENGTH * 2) {
    // Fallback: simple average extrapolation
    const avg = data.reduce((s, v) => s + v, 0) / n;
    return Array(horizon).fill(avg);
  }

  // Initialize level, trend, seasonal
  let level = data.slice(0, SEASON_LENGTH).reduce((s, v) => s + v, 0) / SEASON_LENGTH;
  let trend = 0;
  for (let i = 0; i < SEASON_LENGTH; i++) {
    trend += (data[SEASON_LENGTH + i] - data[i]);
  }
  trend /= (SEASON_LENGTH * SEASON_LENGTH);

  const seasonal = new Array(SEASON_LENGTH);
  for (let i = 0; i < SEASON_LENGTH; i++) {
    seasonal[i] = data[i] - level;
  }

  // Fit
  for (let t = SEASON_LENGTH; t < n; t++) {
    const sIdx = t % SEASON_LENGTH;
    const prevLevel = level;
    level = alpha * (data[t] - seasonal[sIdx]) + (1 - alpha) * (level + trend);
    trend = beta * (level - prevLevel) + (1 - beta) * trend;
    seasonal[sIdx] = gamma * (data[t] - level) + (1 - gamma) * seasonal[sIdx];
  }

  // Forecast
  const forecasted: number[] = [];
  for (let h = 1; h <= horizon; h++) {
    const sIdx = (n + h - 1) % SEASON_LENGTH;
    forecasted.push(level + h * trend + seasonal[sIdx]);
  }

  return forecasted;
}

const PARAM_GRID: HWParams[] = (() => {
  const vals = [0.1, 0.2, 0.3, 0.5, 0.7];
  const grid: HWParams[] = [];
  for (const alpha of vals) {
    for (const beta of [0.01, 0.05]) {
      for (const gamma of vals) {
        grid.push({ alpha, beta, gamma });
      }
    }
  }
  return grid;
})();

export function holtwinters(
  data: number[],
  horizon: number,
  overrides?: { betaOverride?: number; gammaOverride?: number; growthOverride?: number }
): HWResult & { forecastValues: number[][] } {
  if (data.length < 3) {
    return {
      historical: [],
      forecast: [],
      p10: Array(horizon).fill(0),
      p50: Array(horizon).fill(0),
      p90: Array(horizon).fill(0),
      forecastValues: [],
    };
  }

  // Run ensemble
  const allForecasts: number[][] = [];
  for (const params of PARAM_GRID) {
    const p = { ...params };
    if (overrides?.betaOverride !== undefined) p.beta = overrides.betaOverride;
    if (overrides?.gammaOverride !== undefined) p.gamma = overrides.gammaOverride;
    try {
      const fc = holtWintersCore(data, horizon, p);
      // Apply growth override
      if (overrides?.growthOverride !== undefined && overrides.growthOverride !== 0) {
        for (let i = 0; i < fc.length; i++) {
          fc[i] *= (1 + overrides.growthOverride / 100);
        }
      }
      if (fc.every(v => isFinite(v))) {
        allForecasts.push(fc);
      }
    } catch { /* skip bad combos */ }
  }

  if (allForecasts.length === 0) {
    const avg = data.reduce((s, v) => s + v, 0) / data.length;
    const fallback = Array(horizon).fill(avg);
    return {
      historical: [],
      forecast: [],
      p10: fallback,
      p50: fallback,
      p90: fallback,
      forecastValues: [fallback],
    };
  }

  // Compute percentiles
  const p10: number[] = [];
  const p50: number[] = [];
  const p90: number[] = [];

  for (let h = 0; h < horizon; h++) {
    const vals = allForecasts.map(f => f[h]).sort((a, b) => a - b);
    p10.push(percentile(vals, 0.1));
    p50.push(percentile(vals, 0.5));
    p90.push(percentile(vals, 0.9));
  }

  return { historical: [], forecast: [], p10, p50, p90, forecastValues: allForecasts };
}

function percentile(sorted: number[], p: number): number {
  const idx = p * (sorted.length - 1);
  const lower = Math.floor(idx);
  const upper = Math.ceil(idx);
  if (lower === upper) return sorted[lower];
  return sorted[lower] * (upper - idx) + sorted[upper] * (idx - lower);
}
