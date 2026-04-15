export const formatMoney = (v: number): string => {
  const millions = v / 1_000_000;
  return `$${millions.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}M`;
};

export const formatPct = (v: number): string => `${Number(v).toFixed(2)}%`;

export const formatAxis = (v: number): string => `${(v / 1_000_000).toFixed(0)}M`;

export const formatCompact = (v: unknown): string => {
  const n = Number(v);
  if (!isFinite(n)) return '—';
  if (Math.abs(n) >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(1)}B`;
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n.toFixed(0)}`;
};
