export interface ColumnMeta {
  column: string;
  excelHeader: string;
  description: string;
  dataType: "text" | "number";
  notes?: string;
}

export type DataRow = Record<string, unknown>;

export interface ChatMessage {
  role: string;
  content: string;
}

export type MetricKey = "sales" | "margin" | "cogm" | "sales_volume" | "margin_pct";

export interface QueryFilter {
  column: string;
  values: string[];
}

export interface QueryPlan {
  action: "aggregate" | "rank" | "list_columns" | "clarify" | "unsupported";
  metric?: MetricKey;
  group_by?: string[];
  filters?: QueryFilter[];
  sort_direction?: "asc" | "desc";
  limit?: number;
  clarification?: string;
}

export interface PlannerContext {
  total_rows: number;
  columns: string[];
  unique_dimension_values: Record<string, string[]>;
  available_metrics: MetricKey[];
  default_scenario: string | null;
}

interface AggregateBucket {
  dimensions: Record<string, string>;
  rows: number;
  sales: number;
  margin: number;
  cogm: number;
  sales_volume: number;
}

interface QueryExecutionBase {
  columnsUsed: string[];
  filtersApplied: QueryFilter[];
  metric?: MetricKey;
}

export interface SummaryExecution extends QueryExecutionBase {
  kind: "summary";
  value: number;
  matchedRows: number;
}

export interface TableExecution extends QueryExecutionBase {
  kind: "table";
  groupBy: string[];
  rows: Array<Record<string, string | number>>;
}

export interface ClarifyExecution extends QueryExecutionBase {
  kind: "clarify";
  message: string;
}

export interface UnsupportedExecution extends QueryExecutionBase {
  kind: "unsupported";
  message: string;
}

export type QueryExecutionResult = SummaryExecution | TableExecution | ClarifyExecution | UnsupportedExecution;

export const COLUMN_METADATA: ColumnMeta[] = [
  { column: "source_name", excelHeader: "Source.Name", description: "Source file or system name", dataType: "text" },
  { column: "data_source", excelHeader: "Data Source", description: "Origin system of the data", dataType: "text" },
  { column: "reported_sbu", excelHeader: "Reported SBU", description: "Strategic Business Unit as reported", dataType: "text" },
  { column: "sbu", excelHeader: "SBU", description: "Strategic Business Unit", dataType: "text", notes: "Primary organizational grouping." },
  { column: "region", excelHeader: "Region", description: "Geographic region", dataType: "text" },
  { column: "country", excelHeader: "Country", description: "Country of sale", dataType: "text" },
  { column: "sales_entity", excelHeader: "Sales Entity", description: "Legal sales entity", dataType: "text" },
  { column: "currency", excelHeader: "Currency", description: "Currency code", dataType: "text" },
  { column: "sku_code", excelHeader: "SKU code", description: "Unique product identifier", dataType: "text" },
  { column: "sku_desc", excelHeader: "SKU Desc", description: "Full product name with strength and pack details", dataType: "text", notes: "Most granular product level. Use this for SKU questions." },
  { column: "local_code_ndc", excelHeader: "Local code/NDC Code", description: "National Drug Code or local product code", dataType: "text" },
  { column: "division", excelHeader: "Division", description: "Business division", dataType: "text" },
  { column: "product_group", excelHeader: "Product Group", description: "Product family grouping", dataType: "text" },
  { column: "brand_group", excelHeader: "Brand Group", description: "Brand family grouping", dataType: "text" },
  { column: "therapy_area", excelHeader: "Therapy Area", description: "Therapeutic category", dataType: "text", notes: "Key analytical dimension." },
  { column: "manufacturing_source", excelHeader: "Manufacturing Source", description: "Manufacturing plant or source", dataType: "text" },
  { column: "strength_mg", excelHeader: "Strength (mg)", description: "Drug strength in milligrams", dataType: "text" },
  { column: "api_name", excelHeader: "API Name", description: "Active Pharmaceutical Ingredient", dataType: "text" },
  { column: "dosage_form", excelHeader: "Dosage Form", description: "Drug form", dataType: "text" },
  { column: "tag_category", excelHeader: "Tag/Category", description: "Product tag or category", dataType: "text" },
  { column: "platform", excelHeader: "Platform", description: "Technology platform", dataType: "text" },
  { column: "packsize", excelHeader: "Packsize", description: "Units per pack", dataType: "text" },
  { column: "packtype", excelHeader: "Packtype", description: "Packaging type", dataType: "text" },
  { column: "npl_inline", excelHeader: "NPL/Inline", description: "New Product Launch vs Inline", dataType: "text" },
  { column: "launch_year_date", excelHeader: "Launch year and date", description: "Product launch year/date", dataType: "text" },
  { column: "acute_chronic", excelHeader: "Acute/Chronic", description: "Acute or chronic condition", dataType: "text" },
  { column: "copa_division", excelHeader: "Copa division", description: "COPA division", dataType: "text" },
  { column: "segment", excelHeader: "Segment", description: "Market segment", dataType: "text" },
  { column: "sales_channel", excelHeader: "Sales Channel", description: "Distribution channel", dataType: "text" },
  { column: "scenario", excelHeader: "Scenario", description: "Scenario type", dataType: "text", notes: "Default to Actuals unless the user specifies another scenario or wants a scenario comparison." },
  { column: "month_text", excelHeader: "MonthText", description: "Month as text", dataType: "text" },
  { column: "month_name", excelHeader: "MonthName", description: "Month name", dataType: "text" },
  { column: "month_num", excelHeader: "MonthNum", description: "Month number 1-12", dataType: "number" },
  { column: "year", excelHeader: "Year", description: "Calendar year", dataType: "number" },
  { column: "fiscal_year", excelHeader: "FiscalYear", description: "Fiscal year", dataType: "number" },
  { column: "fiscal_quarter", excelHeader: "FiscalQuarter", description: "Fiscal quarter", dataType: "text" },
  { column: "sales_volume", excelHeader: "Sales Volume", description: "Units sold", dataType: "number" },
  { column: "sales", excelHeader: "Sales", description: "Net sales revenue", dataType: "number", notes: "Primary revenue metric." },
  { column: "cogm", excelHeader: "COGM", description: "Cost of Goods Manufactured", dataType: "number" },
  { column: "margin", excelHeader: "Margin", description: "Gross margin", dataType: "number", notes: "Margin % = (margin / sales) * 100." },
];

export const BUSINESS_CONTEXT = `This is a pharmaceutical sales dataset where each row represents one product-month-scenario combination. Use exact dataset calculations only. Always SUM sales, margin, cogm, and sales_volume when aggregating. SKU Desc is the most granular product level, and Therapy Area is a primary analytical dimension.`;

export const PLANNABLE_GROUP_COLUMNS = [
  "sbu",
  "region",
  "country",
  "sales_entity",
  "sku_code",
  "sku_desc",
  "division",
  "product_group",
  "brand_group",
  "therapy_area",
  "manufacturing_source",
  "api_name",
  "dosage_form",
  "tag_category",
  "platform",
  "packsize",
  "packtype",
  "npl_inline",
  "acute_chronic",
  "copa_division",
  "segment",
  "sales_channel",
  "scenario",
  "month_name",
  "month_num",
  "year",
  "fiscal_year",
  "fiscal_quarter",
] as const;

export const PLANNABLE_FILTER_COLUMNS = [...PLANNABLE_GROUP_COLUMNS] as const;
export const PLANNABLE_METRICS = ["sales", "margin", "cogm", "sales_volume", "margin_pct"] as const;

const NUMERIC_FILTER_COLUMNS = new Set(["month_num", "year", "fiscal_year"]);
const MONEY_METRICS = new Set<MetricKey>(["sales", "margin", "cogm"]);
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const MONTH_ALIASES = new Map(
  MONTH_NAMES.flatMap((month, index) => {
    const short = month.slice(0, 3).toLowerCase();
    return [
      [normalizeToken(month), month],
      [short, month],
      [String(index + 1), month],
      [String(index + 1).padStart(2, "0"), month],
    ];
  }),
);

const SCENARIO_ALIASES = new Map<string, string>([
  ["actual", "Actuals"],
  ["actuals", "Actuals"],
  ["budget", "Budgeted"],
  ["budgeted", "Budgeted"],
  ["latestestimate", "Latest Estimate"],
  ["estimate", "Latest Estimate"],
  ["latest", "Latest Estimate"],
  ["forecast", "Forecast"],
]);

const metadataByColumn = new Map(COLUMN_METADATA.map((meta) => [meta.column, meta]));

export function buildPlannerContext(rows: DataRow[]): PlannerContext {
  if (!rows.length) {
    return {
      total_rows: 0,
      columns: [],
      unique_dimension_values: {},
      available_metrics: ["sales", "margin", "cogm", "sales_volume", "margin_pct"],
      default_scenario: null,
    };
  }

  const skipColumns = new Set(["id", "upload_id", "uploaded_at"]);
  const columns = Object.keys(rows[0]).filter((column) => !skipColumns.has(column));
  const unique_dimension_values: Record<string, string[]> = {};

  [
    "sbu",
    "region",
    "country",
    "division",
    "product_group",
    "brand_group",
    "therapy_area",
    "dosage_form",
    "segment",
    "sales_channel",
    "acute_chronic",
    "scenario",
    "month_name",
    "fiscal_quarter",
    "fiscal_year",
    "year",
  ].forEach((column) => {
    const values = Array.from(new Set(rows.map((row) => stringifyValue(row[column])).filter(Boolean)));
    if (values.length) unique_dimension_values[column] = values;
  });

  const defaultScenario = unique_dimension_values.scenario?.find((value) => normalizeToken(value) === "actuals") ?? null;

  return {
    total_rows: rows.length,
    columns,
    unique_dimension_values,
    available_metrics: ["sales", "margin", "cogm", "sales_volume", "margin_pct"],
    default_scenario: defaultScenario,
  };
}

export function buildDeterministicInsights(rows: DataRow[]): string[] {
  const context = buildPlannerContext(rows);
  const baseRows = context.default_scenario
    ? applyFilters(rows, context, [{ column: "scenario", values: [context.default_scenario] }])
    : rows;

  const overall = summarizeRows(baseRows);
  const therapy = aggregateRows(baseRows, ["therapy_area"]).filter((row) => Number(row.sales) > 0);
  const sku = aggregateRows(baseRows, ["sku_desc"]).filter((row) => Number(row.sales) > 0);
  const therapyByMargin = [...therapy].sort((a, b) => Number(b.margin_pct) - Number(a.margin_pct));
  const therapyBySalesAsc = [...therapy].sort((a, b) => Number(a.sales) - Number(b.sales));
  const topSku = [...sku].sort((a, b) => Number(b.sales) - Number(a.sales))[0];
  const weakSku = [...sku]
    .filter((row) => Number(row.sales) >= 10000)
    .sort((a, b) => Number(a.margin_pct) - Number(b.margin_pct))[0];

  const bestTherapy = therapy[0];
  const weakestTherapy = therapyBySalesAsc[0];
  const highestMarginTherapy = therapyByMargin[0];
  const lowestMarginTherapy = [...therapyByMargin].reverse()[0];

  return [
    `Overall ${context.default_scenario || "dataset"} sales are ${formatMetricValue("sales", overall.sales)} with gross margin of ${formatMetricValue("margin", overall.margin)} (${formatMetricValue("margin_pct", calculateMarginPct(overall.sales, overall.margin))}).`,
    bestTherapy && weakestTherapy
      ? `${labelValue("therapy_area", String(bestTherapy.therapy_area))} is the top therapy area by sales at ${formatMetricValue("sales", Number(bestTherapy.sales))}, while ${labelValue("therapy_area", String(weakestTherapy.therapy_area))} is the lowest non-zero therapy area at ${formatMetricValue("sales", Number(weakestTherapy.sales))}.`
      : "No therapy-area level insight is available because the dataset does not contain populated therapy area values.",
    highestMarginTherapy && lowestMarginTherapy
      ? `${labelValue("therapy_area", String(highestMarginTherapy.therapy_area))} has the strongest therapy-area margin at ${formatMetricValue("margin_pct", Number(highestMarginTherapy.margin_pct))}, while ${labelValue("therapy_area", String(lowestMarginTherapy.therapy_area))} is lowest at ${formatMetricValue("margin_pct", Number(lowestMarginTherapy.margin_pct))}.`
      : "Margin percentage insight is unavailable because the dataset does not contain enough populated therapy-area records.",
    topSku
      ? `${labelValue("sku_desc", String(topSku.sku_desc))} is the highest-selling SKU at ${formatMetricValue("sales", Number(topSku.sales))}${weakSku ? `, and ${labelValue("sku_desc", String(weakSku.sku_desc))} has the weakest margin percentage among material SKUs at ${formatMetricValue("margin_pct", Number(weakSku.margin_pct))}` : ""}.`
      : "No SKU-level outlier is available because the dataset does not contain populated SKU descriptions.",
  ];
}

export function isColumnReferenceQuestion(question: string): boolean {
  const normalized = question.toLowerCase();
  return /what\s+columns\s+(did\s+you\s+use|did\s+you\s+reference|were\s+used)/i.test(normalized) || /which\s+columns\s+(did\s+you\s+use|were\s+used)/i.test(normalized);
}

export function isListColumnsQuestion(question: string): boolean {
  const normalized = question.toLowerCase();
  if (isColumnReferenceQuestion(question)) return false;
  return /what\s+columns\s+(do\s+you\s+have|can\s+you\s+access)/i.test(normalized)
    || /list\s+(all\s+)?columns/i.test(normalized)
    || /show\s+(all\s+)?columns/i.test(normalized)
    || /available\s+columns/i.test(normalized);
}

export function buildColumnsCatalogAnswer(): string {
  const header = "- I can reference these uploaded dataset columns exactly as stored.\n\n| DB Column | Excel Header | Description |\n| --- | --- | --- |";
  const rows = COLUMN_METADATA.map((meta) => `| ${escapeMarkdown(meta.column)} | ${escapeMarkdown(meta.excelHeader)} | ${escapeMarkdown(meta.description)} |`);
  return [header, ...rows].join("\n");
}

export function buildColumnsUsedAnswer(plan: QueryPlan, context: PlannerContext): string {
  const filters = withDefaultScenario(plan, context).filters ?? [];
  const reasons = new Map<string, string[]>();

  const pushReason = (column: string, reason: string) => {
    const existing = reasons.get(column) ?? [];
    existing.push(reason);
    reasons.set(column, existing);
  };

  if (plan.metric === "margin_pct") {
    pushReason("margin", "Used to calculate the numerator for margin %.");
    pushReason("sales", "Used to calculate the denominator for margin %.");
  } else if (plan.metric) {
    pushReason(plan.metric, "Summed as the requested metric.");
  }

  filters.forEach((filter) => {
    pushReason(filter.column, `Filtered to ${filter.values.join(", ")}.`);
  });

  (plan.group_by ?? []).forEach((column) => {
    pushReason(column, "Used to group the returned results.");
  });

  const usedColumns = Array.from(reasons.entries());
  if (!usedColumns.length) {
    return "- I did not map that request to an exact dataset query, so there are no deterministic columns to report for it yet.";
  }

  const header = "- I used these columns for the exact calculation.\n\n| Column | Excel Header | Why it was used |\n| --- | --- | --- |";
  const rows = usedColumns.map(([column, reasonList]) => {
    const meta = metadataByColumn.get(column);
    return `| ${escapeMarkdown(column)} | ${escapeMarkdown(meta?.excelHeader ?? "—")} | ${escapeMarkdown(reasonList.join(" "))} |`;
  });

  return [header, ...rows].join("\n");
}

export function executeQueryPlan(rows: DataRow[], context: PlannerContext, rawPlan: QueryPlan): QueryExecutionResult {
  const plan = withDefaultScenario(rawPlan, context);

  if (plan.action === "clarify") {
    return {
      kind: "clarify",
      message: plan.clarification || "- Please clarify the metric or filter you want me to calculate exactly.",
      columnsUsed: [],
      filtersApplied: plan.filters ?? [],
      metric: plan.metric,
    };
  }

  if (plan.action === "unsupported") {
    return {
      kind: "unsupported",
      message: "- I can answer this exactly once you specify a metric, filters, or grouping (for example: `Total Actuals sales for April` or `Top 5 SKU Desc in Inhalation by sales`).",
      columnsUsed: [],
      filtersApplied: plan.filters ?? [],
      metric: plan.metric,
    };
  }

  if (plan.action === "list_columns") {
    return {
      kind: "unsupported",
      message: buildColumnsCatalogAnswer(),
      columnsUsed: [],
      filtersApplied: [],
    };
  }

  if (!plan.metric) {
    return {
      kind: "clarify",
      message: "- Please specify whether you want sales, margin, COGM, sales volume, or margin %.",
      columnsUsed: [],
      filtersApplied: plan.filters ?? [],
    };
  }

  const filteredRows = applyFilters(rows, context, plan.filters ?? []);
  const columnsUsed = getColumnsUsed(plan);

  if (!filteredRows.length) {
    return {
      kind: "unsupported",
      message: `- No rows matched the requested filter set${plan.filters?.length ? ` (${describeFilters(plan.filters)})` : ""}.`,
      columnsUsed,
      filtersApplied: plan.filters ?? [],
      metric: plan.metric,
    };
  }

  const groupBy = (plan.group_by ?? []).filter(Boolean);
  if (!groupBy.length) {
    const totals = summarizeRows(filteredRows);
    return {
      kind: "summary",
      value: getMetricValue(plan.metric, totals),
      matchedRows: filteredRows.length,
      columnsUsed,
      filtersApplied: plan.filters ?? [],
      metric: plan.metric,
    };
  }

  const aggregated = sortAggregatedRows(aggregateRows(filteredRows, groupBy), groupBy, plan.metric, plan.action, plan.sort_direction);
  const limited = plan.action === "rank"
    ? aggregated.slice(0, Math.max(1, Math.min(plan.limit ?? 5, 50)))
    : aggregated;

  return {
    kind: "table",
    groupBy,
    rows: limited,
    columnsUsed,
    filtersApplied: plan.filters ?? [],
    metric: plan.metric,
  };
}

export function formatExecutionResult(plan: QueryPlan, result: QueryExecutionResult): string {
  if (result.kind === "clarify" || result.kind === "unsupported") {
    return result.message;
  }

  const metric = result.metric ?? plan.metric ?? "sales";
  const filterText = result.filtersApplied.length ? ` for ${describeFilters(result.filtersApplied)}` : "";

  if (result.kind === "summary") {
    return `- ${formatMetricLabel(metric)}${filterText}: **${formatMetricValue(metric, result.value)}**`;
  }

  const groupLabels = result.groupBy.map((column) => getColumnLabel(column));
  const titlePrefix = plan.action === "rank"
    ? `${plan.sort_direction === "asc" ? "Bottom" : "Top"} ${result.rows.length}`
    : `${formatMetricLabel(metric)} by ${groupLabels.join(" + ")}`;

  const tableHeader = plan.action === "rank"
    ? `| Rank | ${groupLabels.join(" | ")} | ${formatMetricLabel(metric)} |\n| ---: | ${groupLabels.map(() => "---").join(" | ")} | ---: |`
    : `| ${groupLabels.join(" | ")} | ${formatMetricLabel(metric)} |\n| ${groupLabels.map(() => "---").join(" | ")} | ---: |`;

  const tableRows = result.rows.map((row, index) => {
    const groupCells = result.groupBy.map((column) => escapeMarkdown(String(row[column] ?? "")));
    const metricCell = formatMetricValue(metric, Number(row[metric] ?? 0));
    return plan.action === "rank"
      ? `| ${index + 1} | ${groupCells.join(" | ")} | ${metricCell} |`
      : `| ${groupCells.join(" | ")} | ${metricCell} |`;
  });

  return [`- ${titlePrefix}${filterText}:`, "", tableHeader, ...tableRows].join("\n");
}

export function buildPlannerSystemPrompt(context: PlannerContext): string {
  const columnLines = COLUMN_METADATA.map((meta) => `- ${meta.column} (${meta.excelHeader}): ${meta.description}${meta.notes ? ` [${meta.notes}]` : ""}`).join("\n");
  const dimensionLines = Object.entries(context.unique_dimension_values)
    .map(([column, values]) => `- ${column}: ${values.slice(0, 20).join(", ")}${values.length > 20 ? ", ..." : ""}`)
    .join("\n");

  return `You are a dataset query planner for a pharmaceutical sales dataset.

${BUSINESS_CONTEXT}

AVAILABLE COLUMNS:
${columnLines}

AVAILABLE DIMENSION VALUES:
${dimensionLines}

RULES:
- Plan exact dataset queries only; never answer the user directly.
- Default scenario to Actuals for performance questions unless the user explicitly asks for another scenario or groups by scenario.
- Use sku_desc for SKU questions.
- Use therapy_area for therapy area questions.
- Use month_name for named months and fiscal_year for year-based filters.
- Use action "aggregate" for totals or grouped summaries.
- Use action "rank" for top/bottom questions and include limit.
- Use metric "margin_pct" only when the user explicitly asks for margin percentage or profitability percentage.
- If the request is too ambiguous to map exactly, use action "clarify" with a short clarification message.
- If the request is not a deterministic dataset calculation, use action "unsupported".
- Return only the tool call.`;
}

function withDefaultScenario(plan: QueryPlan, context: PlannerContext): QueryPlan {
  const filters = [...(plan.filters ?? [])];
  const hasScenarioFilter = filters.some((filter) => filter.column === "scenario");
  const groupsByScenario = (plan.group_by ?? []).includes("scenario");

  if (
    context.default_scenario &&
    !hasScenarioFilter &&
    !groupsByScenario &&
    (plan.action === "aggregate" || plan.action === "rank")
  ) {
    filters.push({ column: "scenario", values: [context.default_scenario] });
  }

  return { ...plan, filters };
}

function applyFilters(rows: DataRow[], context: PlannerContext, filters: QueryFilter[]): DataRow[] {
  const resolvedFilters = filters.map((filter) => ({
    column: filter.column,
    values: resolveFilterValues(filter.column, filter.values, context),
  }));

  return rows.filter((row) => resolvedFilters.every((filter) => matchesFilter(row, filter.column, filter.values)));
}

function resolveFilterValues(column: string, values: string[], context: PlannerContext): string[] {
  const uniqueValues = context.unique_dimension_values[column] ?? [];
  const resolved = new Set<string>();

  values.forEach((rawValue) => {
    const normalized = normalizeToken(rawValue);

    if (column === "month_name") {
      const month = MONTH_ALIASES.get(normalized);
      if (month) {
        resolved.add(month);
        return;
      }
    }

    if (column === "scenario") {
      const mapped = SCENARIO_ALIASES.get(normalized);
      if (mapped) {
        resolved.add(mapped);
        return;
      }
    }

    if (NUMERIC_FILTER_COLUMNS.has(column)) {
      const numericValue = String(Number(rawValue));
      if (numericValue !== "NaN") {
        resolved.add(numericValue);
        return;
      }
    }

    const exactMatches = uniqueValues.filter((value) => normalizeToken(value) === normalized);
    if (exactMatches.length) {
      exactMatches.forEach((value) => resolved.add(value));
      return;
    }

    const partialMatches = uniqueValues.filter((value) => {
      const normalizedValue = normalizeToken(value);
      return normalizedValue.includes(normalized) || normalized.includes(normalizedValue);
    });
    if (partialMatches.length) {
      partialMatches.forEach((value) => resolved.add(value));
      return;
    }

    if (rawValue.trim()) resolved.add(rawValue.trim());
  });

  return Array.from(resolved);
}

function matchesFilter(row: DataRow, column: string, filterValues: string[]): boolean {
  if (!filterValues.length) return true;
  const cellValue = row[column];

  if (NUMERIC_FILTER_COLUMNS.has(column)) {
    const normalizedCell = String(Number(cellValue));
    return filterValues.some((value) => normalizedCell === value);
  }

  const normalizedCell = normalizeToken(cellValue);
  return filterValues.some((value) => normalizeToken(value) === normalizedCell);
}

function aggregateRows(rows: DataRow[], groupBy: string[]): Array<Record<string, string | number>> {
  const buckets = new Map<string, AggregateBucket>();

  rows.forEach((row) => {
    const dimensions = Object.fromEntries(groupBy.map((column) => [column, stringifyValue(row[column]) || "(blank)"]));
    const key = groupBy.map((column) => dimensions[column]).join("|||");
    const existing = buckets.get(key) ?? {
      dimensions,
      rows: 0,
      sales: 0,
      margin: 0,
      cogm: 0,
      sales_volume: 0,
    };

    existing.rows += 1;
    existing.sales += numericValue(row.sales);
    existing.margin += numericValue(row.margin);
    existing.cogm += numericValue(row.cogm);
    existing.sales_volume += numericValue(row.sales_volume);
    buckets.set(key, existing);
  });

  return Array.from(buckets.values()).map((bucket) => ({
    ...bucket.dimensions,
    rows: bucket.rows,
    sales: roundNumber(bucket.sales),
    margin: roundNumber(bucket.margin),
    cogm: roundNumber(bucket.cogm),
    sales_volume: roundNumber(bucket.sales_volume),
    margin_pct: roundNumber(calculateMarginPct(bucket.sales, bucket.margin), 2),
  }));
}

function summarizeRows(rows: DataRow[]) {
  return rows.reduce(
    (totals, row) => {
      totals.sales += numericValue(row.sales);
      totals.margin += numericValue(row.margin);
      totals.cogm += numericValue(row.cogm);
      totals.sales_volume += numericValue(row.sales_volume);
      return totals;
    },
    { sales: 0, margin: 0, cogm: 0, sales_volume: 0 },
  );
}

function sortAggregatedRows(
  rows: Array<Record<string, string | number>>,
  groupBy: string[],
  metric: MetricKey,
  action: QueryPlan["action"],
  sortDirection?: "asc" | "desc",
) {
  const direction = sortDirection ?? (action === "rank" ? "desc" : undefined);
  const sorted = [...rows];

  if (direction) {
    sorted.sort((a, b) => {
      const aValue = Number(a[metric] ?? 0);
      const bValue = Number(b[metric] ?? 0);
      return direction === "asc" ? aValue - bValue : bValue - aValue;
    });
    return sorted;
  }

  if (groupBy.length === 1 && groupBy[0] === "month_name") {
    sorted.sort((a, b) => monthIndex(String(a.month_name)) - monthIndex(String(b.month_name)));
    return sorted;
  }

  if (groupBy.length === 1 && groupBy[0] === "fiscal_quarter") {
    sorted.sort((a, b) => quarterIndex(String(a.fiscal_quarter)) - quarterIndex(String(b.fiscal_quarter)));
    return sorted;
  }

  if (groupBy.length === 1 && ["month_num", "year", "fiscal_year"].includes(groupBy[0])) {
    sorted.sort((a, b) => Number(a[groupBy[0]] ?? 0) - Number(b[groupBy[0]] ?? 0));
    return sorted;
  }

  sorted.sort((a, b) => Number(b[metric] ?? 0) - Number(a[metric] ?? 0));
  return sorted;
}

function getColumnsUsed(plan: QueryPlan): string[] {
  const used = new Set<string>();

  if (plan.metric === "margin_pct") {
    used.add("margin");
    used.add("sales");
  } else if (plan.metric) {
    used.add(plan.metric);
  }

  (plan.group_by ?? []).forEach((column) => used.add(column));
  (plan.filters ?? []).forEach((filter) => used.add(filter.column));
  return Array.from(used);
}

function getMetricValue(metric: MetricKey, totals: ReturnType<typeof summarizeRows>) {
  if (metric === "margin_pct") return calculateMarginPct(totals.sales, totals.margin);
  return totals[metric];
}

function formatMetricLabel(metric: MetricKey): string {
  switch (metric) {
    case "sales":
      return "Sales";
    case "margin":
      return "Margin";
    case "cogm":
      return "COGM";
    case "sales_volume":
      return "Sales Volume";
    case "margin_pct":
      return "Margin %";
  }
}

function formatMetricValue(metric: MetricKey, value: number): string {
  if (!Number.isFinite(value)) return "0";
  if (metric === "margin_pct") return `${roundNumber(value, 2).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
  if (MONEY_METRICS.has(metric)) return `$${roundNumber(value).toLocaleString("en-US")}`;
  return roundNumber(value).toLocaleString("en-US");
}

function describeFilters(filters: QueryFilter[]): string {
  return filters
    .map((filter) => `${getColumnLabel(filter.column)} = ${filter.values.join(", ")}`)
    .join("; ");
}

function getColumnLabel(column: string): string {
  return metadataByColumn.get(column)?.excelHeader ?? column;
}

function labelValue(column: string, value: string): string {
  if (!value || value === "(blank)") return `${getColumnLabel(column)} '(blank)'`;
  return `${value}`;
}

function numericValue(value: unknown): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function stringifyValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function normalizeToken(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function calculateMarginPct(sales: number, margin: number): number {
  return sales ? (margin / sales) * 100 : 0;
}

function roundNumber(value: number, decimals = 0): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function monthIndex(value: string): number {
  const month = MONTH_ALIASES.get(normalizeToken(value));
  return month ? MONTH_NAMES.indexOf(month) : Number.MAX_SAFE_INTEGER;
}

function quarterIndex(value: string): number {
  const match = value.match(/(\d+)/);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

function escapeMarkdown(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\n/g, " ").trim();
}