const CHART_COLORS = [
  '#0F6FBF', '#10B981', '#F59E0B', '#8B5CF6',
  '#EF4444', '#06B6D4', '#F97316', '#EC4899',
  '#6366F1', '#14B8A6', '#D946EF', '#84CC16',
];

const colorAssignments = new Map<string, string>();

export const getDimensionColor = (value: string): string => {
  if (colorAssignments.has(value)) return colorAssignments.get(value)!;
  const idx = colorAssignments.size % CHART_COLORS.length;
  colorAssignments.set(value, CHART_COLORS[idx]);
  return CHART_COLORS[idx];
};

export const resetColorMap = () => colorAssignments.clear();

export const CHART_COLORS_ARRAY = CHART_COLORS;
