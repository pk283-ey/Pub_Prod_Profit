/**
 * Monte Carlo Simulation Engine
 * Triangular sampling for price erosion, normal for volume growth, uniform for launch ramp-up.
 */

export interface MCInput {
  baseRevenue: number;
  quarters: number;
  iterations: number;
  priceErosion: { min: number; mode: number; max: number };
  volumeGrowth: { mean: number; std: number };
  launchRampUp: { enabled: boolean; min: number; max: number };
}

export interface MCResult {
  quarterlyData: {
    quarter: number;
    p5: number;
    p25: number;
    p50: number;
    p75: number;
    p95: number;
    mean: number;
    values: number[];
  }[];
  overall: {
    mean: number;
    p5: number;
    p95: number;
    probHitTarget: number;
  };
}

export function triangularSample(min: number, mode: number, max: number): number {
  const u = Math.random();
  const fc = (mode - min) / (max - min);
  if (u < fc) {
    return min + Math.sqrt(u * (max - min) * (mode - min));
  }
  return max - Math.sqrt((1 - u) * (max - min) * (max - mode));
}

export function normalSample(mean: number, std: number): number {
  // Box-Muller transform
  const u1 = Math.random();
  const u2 = Math.random();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mean + std * z;
}

export function uniformSample(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function percentile(sorted: number[], p: number): number {
  const idx = p * (sorted.length - 1);
  const lower = Math.floor(idx);
  const upper = Math.ceil(idx);
  if (lower === upper) return sorted[lower];
  return sorted[lower] * (upper - idx) + sorted[upper] * (idx - lower);
}

export function runMonteCarlo(input: MCInput, budgetTarget: number | null): MCResult {
  const { baseRevenue, quarters, iterations, priceErosion, volumeGrowth, launchRampUp } = input;

  const quarterlyResults: number[][] = Array.from({ length: quarters }, () => []);

  for (let i = 0; i < iterations; i++) {
    let revenue = baseRevenue;

    for (let q = 0; q < quarters; q++) {
      // Price erosion (quarterly)
      const priceEffect = triangularSample(priceErosion.min, priceErosion.mode, priceErosion.max);
      // Volume growth (quarterly)
      const volEffect = normalSample(volumeGrowth.mean, volumeGrowth.std);
      // Launch ramp-up
      let launchEffect = 0;
      if (launchRampUp.enabled) {
        launchEffect = uniformSample(launchRampUp.min, launchRampUp.max);
      }

      revenue = revenue * (1 + priceEffect) * (1 + volEffect) * (1 + launchEffect);
      quarterlyResults[q].push(revenue);
    }
  }

  const quarterlyData = quarterlyResults.map((vals, qi) => {
    const sorted = [...vals].sort((a, b) => a - b);
    return {
      quarter: qi + 1,
      p5: percentile(sorted, 0.05),
      p25: percentile(sorted, 0.25),
      p50: percentile(sorted, 0.5),
      p75: percentile(sorted, 0.75),
      p95: percentile(sorted, 0.95),
      mean: vals.reduce((s, v) => s + v, 0) / vals.length,
      values: sorted,
    };
  });

  // Overall: sum across quarters for each iteration
  const totalByIteration: number[] = [];
  for (let i = 0; i < iterations; i++) {
    let total = 0;
    for (let q = 0; q < quarters; q++) {
      total += quarterlyResults[q][i];
    }
    totalByIteration.push(total);
  }
  const sortedTotal = [...totalByIteration].sort((a, b) => a - b);
  const overallMean = totalByIteration.reduce((s, v) => s + v, 0) / iterations;
  const probHitTarget = budgetTarget
    ? totalByIteration.filter(v => v >= budgetTarget).length / iterations * 100
    : 0;

  return {
    quarterlyData,
    overall: {
      mean: overallMean,
      p5: percentile(sortedTotal, 0.05),
      p95: percentile(sortedTotal, 0.95),
      probHitTarget,
    },
  };
}
