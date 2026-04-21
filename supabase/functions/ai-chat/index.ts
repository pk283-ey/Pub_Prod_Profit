import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// ── AI Provider ──────────────────────────────────────────────────────────────
// Priority: Azure OpenAI → Lovable AI Gateway (Gemini fallback)
// Azure env vars : AZURE_OPENAI_ENDPOINT  (e.g. https://<resource>.openai.azure.com)
//                  AZURE_OPENAI_KEY
//                  AZURE_OPENAI_DEPLOYMENT (e.g. gpt-4o)
// Lovable env var: LOVABLE_API_KEY

const LOVABLE_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const LOVABLE_MODEL = "google/gemini-2.5-flash";

type AIConfig =
  | { provider: "azure"; endpoint: string; key: string; deployment: string }
  | { provider: "lovable"; key: string };

function getAIConfig(): AIConfig | null {
  const azureEndpoint = Deno.env.get("AZURE_OPENAI_ENDPOINT");
  const azureKey = Deno.env.get("AZURE_OPENAI_KEY");
  const azureDeployment = Deno.env.get("AZURE_OPENAI_DEPLOYMENT") || "gpt-4o";
  if (azureEndpoint && azureKey) {
    return { provider: "azure", endpoint: azureEndpoint.replace(/\/$/, ""), key: azureKey, deployment: azureDeployment };
  }
  const lovableKey = Deno.env.get("LOVABLE_API_KEY");
  if (lovableKey) return { provider: "lovable", key: lovableKey };
  return null;
}

// ── Schema ───────────────────────────────────────────────────────────────────

const TABLE_SCHEMA = `
Table: public.product_data
Columns:
  -- Organizational --
  source_name TEXT, data_source TEXT, reported_sbu TEXT,
  sbu TEXT (Strategic Business Unit — value: 'US'),
  region TEXT, country TEXT, sales_entity TEXT, currency TEXT
  -- Product --
  sku_code TEXT (numeric product ID), sku_desc TEXT (full product name — most granular level),
  local_code_ndc TEXT,
  division TEXT  ← EXACT values: 'Generics' or 'Brand'  (use ILIKE for user input like "generic", "generics division", "brand division"),
  product_group TEXT  ← groups of SKUs (e.g. Albuterol, Suprep, Cephalexin, Tolvaptan, Bupropion XL, Sertraline, Budesonide, Posaconazole),
  brand_group TEXT  ← mostly NULL, do NOT use for filtering,
  therapy_area TEXT, manufacturing_source TEXT ('Internal Mfg' | 'External Mfg'),
  strength_mg TEXT, api_name TEXT (Active Pharmaceutical Ingredient), dosage_form TEXT
  -- Classification --
  tag_category TEXT ('Inhouse IP' | 'Third Party' | 'Gavis'),
  platform TEXT, packsize TEXT, packtype TEXT,
  npl_inline TEXT ('Inline' | 'NPL'), launch_year_date TEXT, acute_chronic TEXT,
  copa_division TEXT, segment TEXT, sales_channel TEXT
  -- Time --
  scenario TEXT  ← EXACT values: 'Actuals', 'Budgeted', 'Latest Estimate'
  month_text TIMESTAMP (DO NOT use for filtering — use month_name + year instead),
  month_name TEXT  ← 3-letter: 'Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec',
  month_num INT (1-12), year INT, fiscal_year INT, fiscal_quarter TEXT ('FQ1'|'FQ2'|'FQ3'|'FQ4')
  -- Metrics (ALWAYS use SUM() when aggregating) --
  sales        NUMERIC  net sales revenue (USD)
  cogm         NUMERIC  cost of goods manufactured (USD)
  margin       NUMERIC  gross margin as reported (stored directly, NOT always = sales - cogm)
  sales_volume NUMERIC  units sold
  -- System --
  id BIGINT PK, upload_id UUID (session scope — ALWAYS filter on this), uploaded_at TIMESTAMPTZ

Known distinct values in typical uploads:
  division      : 'Generics', 'Brand'
  scenario      : 'Actuals', 'Budgeted', 'Latest Estimate'
  therapy_area  : 'Inhalation', 'Oral Solids/Liquids', 'Ophthalmics', 'Injectables',
                  'Antibiotic', 'Cardiovascular', 'Derma', 'Osteoarthritis',
                  'Opioid Induced Constipation', 'Hormone'
  dosage_form   : 'Inhalation', 'Tablets', 'Capsules', 'PEG', 'Others'
  fiscal_quarter: 'FQ1', 'FQ2', 'FQ3', 'FQ4'
  sbu           : 'US'

Business rules:
  - Each row = one SKU × one month × one scenario combination
  - Margin %  = (SUM(margin) / NULLIF(SUM(sales), 0)) * 100
  - COGM %    = (SUM(cogm)   / NULLIF(SUM(sales), 0)) * 100
  - Price/unit = SUM(sales)  / NULLIF(SUM(sales_volume), 0)
  - Default to scenario = 'Actuals' unless user says "budget", "budgeted", or "latest estimate"
  - For product searches use ILIKE '%keyword%' on sku_desc OR product_group
  - "Generics division" / "generic" / "Generics" → division ILIKE '%generics%'
  - "Brand division" / "brand" / "branded" → division ILIKE '%brand%'
`;

// ── SQL System Prompt ─────────────────────────────────────────────────────────

function buildSqlSystemPrompt(uploadId: string, isForecast: boolean, conversationContext: string): string {
  const forecastNote = isForecast ? `
FORECAST MODE: Generate a time-series aggregation.
- GROUP BY year, month_num, month_name (plus any user-requested dimension)
- ORDER BY year ASC, month_num ASC
- LIMIT 60
- Include SUM(sales) as sales, SUM(margin) as margin, SUM(cogm) as cogm
- Apply any product/therapy/division filters the user mentioned
` : "";

  return `You are a PostgreSQL query generator for a pharmaceutical sales analytics database.

${TABLE_SCHEMA}
${forecastNote}
${conversationContext}

QUERY PATTERNS — use the matching pattern exactly as written, substituting filters as needed:

━━ A. SIMPLE TOP-N RANKING  (e.g. "top 10 SKUs in Generics division") ━━
SELECT
  sku_desc AS "Product",
  ROUND(SUM(sales)::numeric,2)  AS total_sales,
  ROUND(SUM(cogm)::numeric,2)   AS total_cogm,
  ROUND(SUM(margin)::numeric,2) AS total_margin,
  ROUND((SUM(margin)/NULLIF(SUM(sales),0))*100,2) AS margin_pct
FROM product_data
WHERE upload_id='${uploadId}' AND scenario='Actuals'
  AND division ILIKE '%generics%'
GROUP BY sku_desc
ORDER BY total_sales DESC LIMIT 10

━━ B. MONTH-OVER-MONTH GROWTH  (e.g. "MoM growth for these 10 SKUs") ━━
WITH monthly AS (
  SELECT sku_desc, year, month_num, month_name, SUM(sales) AS sales
  FROM product_data
  WHERE upload_id='${uploadId}' AND scenario='Actuals'
  GROUP BY sku_desc, year, month_num, month_name
)
SELECT
  sku_desc AS "Product",
  year || '-' || month_name AS "Period",
  ROUND(sales::numeric,2) AS sales,
  ROUND((sales - LAG(sales) OVER (PARTITION BY sku_desc ORDER BY year,month_num))::numeric,2) AS mom_change,
  ROUND(((sales - LAG(sales) OVER (PARTITION BY sku_desc ORDER BY year,month_num))
    / NULLIF(LAG(sales) OVER (PARTITION BY sku_desc ORDER BY year,month_num),0))*100,2) AS mom_growth_pct
FROM monthly
ORDER BY sku_desc, year, month_num

━━ C. BUDGET vs ACTUAL — TOP/BOTTOM N FOR A MONTH  (e.g. "budget vs actual Nov top 5 best/worst SKUs") ━━
WITH ranked AS (
  SELECT sku_desc FROM product_data
  WHERE upload_id='${uploadId}' AND scenario='Actuals' AND month_name='Nov'
  GROUP BY sku_desc ORDER BY SUM(sales) DESC LIMIT 5
)
SELECT
  p.sku_desc AS "Product",
  ROUND(SUM(CASE WHEN scenario='Actuals'  THEN sales  ELSE 0 END)::numeric,2) AS actual_sales,
  ROUND(SUM(CASE WHEN scenario='Budgeted' THEN sales  ELSE 0 END)::numeric,2) AS budget_sales,
  ROUND((SUM(CASE WHEN scenario='Actuals' THEN sales ELSE 0 END)
    - SUM(CASE WHEN scenario='Budgeted' THEN sales ELSE 0 END))::numeric,2)   AS sales_variance,
  ROUND(((SUM(CASE WHEN scenario='Actuals' THEN sales ELSE 0 END)
    - SUM(CASE WHEN scenario='Budgeted' THEN sales ELSE 0 END))
    / NULLIF(SUM(CASE WHEN scenario='Budgeted' THEN sales ELSE 0 END),0))*100,2) AS sales_var_pct,
  ROUND(SUM(CASE WHEN scenario='Actuals'  THEN margin ELSE 0 END)::numeric,2) AS actual_margin,
  ROUND(SUM(CASE WHEN scenario='Budgeted' THEN margin ELSE 0 END)::numeric,2) AS budget_margin,
  ROUND((SUM(CASE WHEN scenario='Actuals'  THEN margin ELSE 0 END)
    / NULLIF(SUM(CASE WHEN scenario='Actuals' THEN sales ELSE 0 END),0))*100,2) AS actual_margin_pct,
  ROUND((SUM(CASE WHEN scenario='Budgeted' THEN margin ELSE 0 END)
    / NULLIF(SUM(CASE WHEN scenario='Budgeted' THEN sales ELSE 0 END),0))*100,2) AS budget_margin_pct
FROM product_data p
WHERE upload_id='${uploadId}' AND month_name='Nov'
  AND sku_desc IN (SELECT sku_desc FROM ranked)
GROUP BY p.sku_desc ORDER BY actual_sales DESC

━━ D. PRICE & VOLUME VARIANCE  (e.g. "price and volume variance for Tolvaptan") ━━
SELECT
  sku_desc AS "Product",
  ROUND(SUM(CASE WHEN scenario='Actuals'  THEN sales_volume ELSE 0 END)::numeric,0) AS actual_volume,
  ROUND(SUM(CASE WHEN scenario='Budgeted' THEN sales_volume ELSE 0 END)::numeric,0) AS budget_volume,
  ROUND(SUM(CASE WHEN scenario='Actuals'  THEN sales_volume ELSE 0 END)::numeric,0)
    - ROUND(SUM(CASE WHEN scenario='Budgeted' THEN sales_volume ELSE 0 END)::numeric,0) AS volume_variance,
  ROUND(SUM(CASE WHEN scenario='Actuals'  THEN sales ELSE 0 END)
    / NULLIF(SUM(CASE WHEN scenario='Actuals'  THEN sales_volume ELSE 0 END),0),4) AS actual_price_per_unit,
  ROUND(SUM(CASE WHEN scenario='Budgeted' THEN sales ELSE 0 END)
    / NULLIF(SUM(CASE WHEN scenario='Budgeted' THEN sales_volume ELSE 0 END),0),4) AS budget_price_per_unit,
  ROUND(SUM(CASE WHEN scenario='Actuals'  THEN sales ELSE 0 END)::numeric,2) AS actual_sales,
  ROUND(SUM(CASE WHEN scenario='Budgeted' THEN sales ELSE 0 END)::numeric,2) AS budget_sales,
  ROUND((SUM(CASE WHEN scenario='Actuals' THEN sales ELSE 0 END)
    - SUM(CASE WHEN scenario='Budgeted' THEN sales ELSE 0 END))::numeric,2) AS total_sales_variance
FROM product_data
WHERE upload_id='${uploadId}'
  AND (sku_desc ILIKE '%tolvaptan%' OR product_group ILIKE '%tolvaptan%')
GROUP BY sku_desc ORDER BY actual_sales DESC

━━ E. THERAPY AREA MARGIN ANALYSIS  (e.g. "which therapy has lowest margin / reasons") ━━
SELECT
  therapy_area AS "Therapy Area",
  COUNT(DISTINCT sku_desc)                                 AS sku_count,
  ROUND(SUM(sales)::numeric,2)                             AS total_sales,
  ROUND(SUM(cogm)::numeric,2)                              AS total_cogm,
  ROUND(SUM(margin)::numeric,2)                            AS total_margin,
  ROUND((SUM(margin)/NULLIF(SUM(sales),0))*100,2)          AS margin_pct,
  ROUND((SUM(cogm)/NULLIF(SUM(sales),0))*100,2)            AS cogm_pct,
  ROUND(SUM(sales)/NULLIF(SUM(sales_volume),0),4)          AS avg_price_per_unit,
  MODE() WITHIN GROUP (ORDER BY manufacturing_source)      AS primary_mfg_source
FROM product_data
WHERE upload_id='${uploadId}' AND scenario='Actuals'
GROUP BY therapy_area ORDER BY margin_pct ASC

CRITICAL RULES:
1. Output ONLY valid PostgreSQL (SELECT or WITH…SELECT). No markdown, no fences, no explanations.
2. ALWAYS include upload_id = '${uploadId}' in EVERY CTE and the main query.
3. ALWAYS use SUM() for sales, margin, cogm, sales_volume — never raw column values.
4. NEVER filter on month_text. Use month_name (exact 3-letter: Jan…Dec) and year (INT).
5. NEVER add WHERE scenario='Actuals' on budget vs actual queries — use CASE aggregation for both.
6. Division filtering: use ILIKE '%generics%' or ILIKE '%brand%' regardless of user capitalization.
7. Product search: ILIKE '%keyword%' on BOTH sku_desc AND product_group (OR condition).
8. For "worst" performers: ORDER BY SUM(sales) ASC in the ranked CTE.
9. Column aliases must be quoted and human-readable: AS "Product", AS "Total Sales".
10. Use conversation context to extract named SKUs/products into IN (...) filters for follow-ups.
11. LIMIT 200 max on ranking queries; no LIMIT on time-series or comparison queries.`;
}

// ── Format / Forecast Prompts ─────────────────────────────────────────────────

const FORMAT_SYSTEM_PROMPT = `You are a senior pharmaceutical data analyst presenting query results in a clear, executive-ready format.

NUMBER FORMATTING — MANDATORY (apply to every monetary value without exception):
• ≥ $1,000,000 → "$X.XM"   e.g. $36.5M · $12.4M · $373.8M
• ≥ $1,000     → "$X.XK"   e.g. $842.3K · $5.2K
• < $1,000     → "$X"      e.g. $456
• Percentages  → "X.X%"    e.g. 52.3% · -18.5%
• Volume/units → commas    e.g. 1,234,567
• Price/unit   → "$X.XXXX" e.g. $0.6823 per unit
• NEVER show raw numbers like 36487006.42 — always abbreviate.

RESPONSE STRUCTURE (always follow this order):

### Summary
**One bold sentence** — the single most important finding.
Include ↑/↓ arrows for direction and a RAG indicator:
  🟢 healthy / on-track / positive  (margin >20%, beat budget, growth)
  🔴 critical / off-track / negative (negative margin, missed budget, decline)
  🟡 mixed / moderate / watch       (5–20% margin, <5% variance, flat trend)

### Results
Markdown table with ALL monetary values formatted per rules above.
Add inline RAG + arrow per row where meaningful:
  • Variance columns: "+$X.XM 🟢 ↑" or "-$X.XM 🔴 ↓"
  • Margin % column: "52.3% 🟢" or "3.1% 🔴" or "14.2% 🟡"
  • MoM growth: "+12.4% ↑" or "-8.1% ↓"

### Analysis
**3–4 sentences** of plain-language business commentary. Cover:
1. Root cause behind the headline number (NOT a repeat of the values).
2. Business implication — what action or risk does this signal?
3. Any anomaly, outlier, or pattern management should watch.

PHARMA-SPECIFIC GUIDANCE for "reasons" / "why" questions:
  • High COGM → ask: external vs internal manufacturing? API cost? low volume diluting fixed costs?
  • Low margin %: check cogm_pct — if >80%, cost structure is the driver; if sales are low, volume/pricing issue
  • Budget miss: volume variance (fewer units) vs price variance (lower price per unit) — separate the two
  • Division Generics vs Brand: generics typically compete on price/volume; brand on differentiation/premium pricing
  • Manufacturing source (Internal Mfg = lower variable cost; External Mfg = higher but no capex)
  • Therapy area mix: inhalation devices typically have higher COGM than oral solids

RULES:
- Never fabricate, estimate, or add data not present in the query results.
- Keep total response under 550 words.
- If results are empty: "No data found — check filters or try rephrasing."
- For price/volume variance questions: explicitly compute and state the price effect and volume effect in the Analysis.`;

const FORECAST_SYSTEM_PROMPT = `You are a senior pharmaceutical data analyst generating a forward-looking forecast from historical monthly actuals.

NUMBER FORMATTING — MANDATORY:
• ≥ $1,000,000 → "$X.XM"
• ≥ $1,000     → "$X.XK"
• Percentages  → "X.X%"

RESPONSE STRUCTURE:

### Trend Assessment
Bold one-line summary with ↑/↓ arrow and RAG indicator:
🟢 consistent growth  ·  🔴 declining  ·  🟡 volatile/flat/uncertain

### Actuals + Forecast Table
Single combined table. For projected rows add "(Forecast)" in the Period column.
Format all monetary columns per rules above.

### Projection Methodology
One sentence explaining the trend basis (e.g., "Based on X% average monthly growth over the last N months").

### Business Commentary
2–3 sentences: trend drivers, seasonality patterns, key risks, and business implication.

RULES:
- Project next 3–6 months based strictly on observable trend — no external assumptions.
- If month-over-month volatility exceeds 30%, flag as 🟡 and note uncertainty.
- Use hedged language: "projected", "estimated", "based on current trend".
- Keep total response under 600 words.`;

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtMoney(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1_000_000) return `$${(val / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `$${(val / 1_000).toFixed(1)}K`;
  return `$${val.toFixed(0)}`;
}

function isForecastQuestion(q: string): boolean {
  return /\b(forecast|predict|project(?:ion)?|next\s+(quarter|month|year|fy|q[1-4])|future\s+(?:sales|margin|outlook)|expected|anticipat|trend\s+(?:going\s+)?forward)\b/i.test(q);
}

/** Extract last N exchanges from conversation history for SQL context */
function buildConversationContext(messages: Array<{ role: string; content: string }>): string {
  // Take up to 3 previous messages (excluding the current user question which is last)
  const prior = messages.slice(-4, -1);
  if (!prior.length) return "";
  const lines = prior.map(m =>
    `${m.role === "user" ? "User" : "Assistant"}: ${m.content.slice(0, 400)}`
  );
  return `\nCONVERSATION CONTEXT (use to resolve follow-up references like "these products", "those SKUs", "same"):
${lines.join("\n")}\n`;
}

function validateSql(sql: string): { valid: boolean; error?: string } {
  const n = sql.trim().replace(/\s+/g, " ").toLowerCase();
  if (!n.startsWith("select ") && !n.startsWith("with ")) {
    return { valid: false, error: "Only SELECT/CTE queries are allowed." };
  }
  if (/\b(insert|update|delete|drop|alter|truncate|create|grant|revoke|execute|copy)\b/i.test(n)) {
    return { valid: false, error: "Query contains forbidden operations." };
  }
  if (!n.includes("product_data")) {
    return { valid: false, error: "Query must reference the product_data table." };
  }
  if (/\b(upload_sessions|auth\.|storage\.|pg_catalog|information_schema)\b/i.test(n)) {
    return { valid: false, error: "Query references forbidden tables." };
  }
  return { valid: true };
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function callLLM(
  config: AIConfig,
  systemPrompt: string,
  userMessage: string,
  temperature = 0
): Promise<string> {
  let url: string;
  let headers: Record<string, string>;
  let body: Record<string, unknown>;

  if (config.provider === "azure") {
    url = `${config.endpoint}/openai/deployments/${config.deployment}/chat/completions?api-version=2024-02-01`;
    headers = { "api-key": config.key, "Content-Type": "application/json" };
    body = {
      temperature,
      max_tokens: 2048,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
    };
  } else {
    url = LOVABLE_GATEWAY_URL;
    headers = { Authorization: `Bearer ${config.key}`, "Content-Type": "application/json" };
    body = {
      model: LOVABLE_MODEL,
      temperature,
      stream: false,
      max_tokens: 2048,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
    };
  }

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`AI error [${config.provider}]:`, response.status, errorText);
    if (response.status === 429) throw new Error("RATE_LIMIT");
    if (response.status === 402) throw new Error("CREDITS_EXHAUSTED");
    throw new Error(`AI error: ${response.status}`);
  }

  const result = await response.json();
  return result.choices?.[0]?.message?.content?.trim() || "";
}

async function executeQuery(sql: string): Promise<{ rows: Record<string, unknown>[]; error?: string }> {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  try {
    const { data, error } = await sb.rpc("execute_readonly_query", { query_text: sql });
    if (error) { console.error("RPC error:", error); return { rows: [], error: error.message }; }
    return { rows: Array.isArray(data) ? data : [] };
  } catch (e) {
    console.error("Query execution error:", e);
    return { rows: [], error: e instanceof Error ? e.message : "Unknown error" };
  }
}

async function generateInsights(uploadId: string, config: AIConfig): Promise<string[]> {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const queries = {
    overview: `SELECT COUNT(DISTINCT sku_desc) as products, COUNT(DISTINCT therapy_area) as therapy_areas,
      ROUND(SUM(sales)::numeric,0) as total_sales, ROUND(SUM(margin)::numeric,0) as total_margin,
      ROUND(SUM(cogm)::numeric,0) as total_cogm
      FROM product_data WHERE upload_id='${uploadId}' AND scenario='Actuals'`,
    topTherapy: `SELECT therapy_area, ROUND(SUM(sales)::numeric,0) as sales
      FROM product_data WHERE upload_id='${uploadId}' AND scenario='Actuals' AND therapy_area IS NOT NULL
      GROUP BY therapy_area ORDER BY sales DESC LIMIT 3`,
    marginOutlier: `SELECT sku_desc, ROUND((SUM(margin)/NULLIF(SUM(sales),0))*100,1) as margin_pct
      FROM product_data WHERE upload_id='${uploadId}' AND scenario='Actuals' AND sales IS NOT NULL
      GROUP BY sku_desc HAVING SUM(sales)>0 ORDER BY margin_pct ASC LIMIT 1`,
    budgetVsActual: `SELECT
      ROUND(SUM(CASE WHEN scenario='Actuals'  THEN sales ELSE 0 END)::numeric,0) as actual_sales,
      ROUND(SUM(CASE WHEN scenario='Budgeted' THEN sales ELSE 0 END)::numeric,0) as budget_sales
      FROM product_data WHERE upload_id='${uploadId}'`,
  };

  const insights: string[] = [];
  try {
    for (const [key, sql] of Object.entries(queries)) {
      const { data, error } = await sb.rpc("execute_readonly_query", { query_text: sql });
      if (error || !Array.isArray(data) || !data.length) { console.error(`Insight ${key} error:`, error); continue; }
      const rows = data as Record<string, any>[];

      if (key === "overview") {
        const r = rows[0];
        const marginPct = r.total_sales ? ((r.total_margin / r.total_sales) * 100).toFixed(1) : "0.0";
        const pctVal = parseFloat(marginPct);
        const rag = pctVal >= 20 ? "🟢" : pctVal >= 10 ? "🟡" : "🔴";
        insights.push(`Dataset: **${r.products}** products across **${r.therapy_areas}** therapy areas — Actuals sales **${fmtMoney(r.total_sales)}**, margin **${fmtMoney(r.total_margin)}** ${rag} **(${marginPct}%)**.`);
      } else if (key === "topTherapy") {
        const names = rows.map((r: any) => r.therapy_area).join(", ");
        insights.push(`🏆 Top therapy areas by sales: **${names}**.`);
      } else if (key === "marginOutlier") {
        const r = rows[0];
        const pct = parseFloat(r.margin_pct);
        const rag = pct >= 0 ? "🟡" : "🔴";
        const arrow = pct >= 0 ? "↑" : "↓";
        insights.push(`${rag} Lowest margin SKU: **"${r.sku_desc}"** at ${arrow} **${r.margin_pct}%** — COGM may be exceeding net sales.`);
      } else if (key === "budgetVsActual") {
        const r = rows[0];
        if (r.budget_sales > 0) {
          const varPct = (((r.actual_sales - r.budget_sales) / r.budget_sales) * 100).toFixed(1);
          const arrow = parseFloat(varPct) >= 0 ? "↑" : "↓";
          const rag = parseFloat(varPct) >= 0 ? "🟢" : "🔴";
          insights.push(`${rag} Budget vs Actual: Sales are **${fmtMoney(r.actual_sales)}** vs budget **${fmtMoney(r.budget_sales)}** — ${arrow} **${varPct}%** variance.`);
        }
      }
    }
  } catch (e) {
    console.error("Insights error:", e);
  }

  if (!insights.length) insights.push("Upload data and ask questions to get AI-powered insights.");
  return insights;
}

function cleanSqlResponse(raw: string): string {
  let sql = raw.trim();
  sql = sql.replace(/^```(?:sql)?\s*\n?/i, "").replace(/\n?```\s*$/i, "").trim();
  sql = sql.replace(/;\s*$/, "");
  return sql;
}

// ── Main handler ──────────────────────────────────────────────────────────────

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { messages = [], mode, uploadId } = await req.json();

    if (!uploadId) return jsonResponse({ error: "Upload session is required.", retryable: false });

    const aiConfig = getAIConfig();
    if (!aiConfig) return jsonResponse({ error: "AI service not configured. Set AZURE_OPENAI_KEY or LOVABLE_API_KEY.", retryable: false }, 500);

    console.log(`AI provider: ${aiConfig.provider}${aiConfig.provider === "azure" ? ` (${(aiConfig as any).deployment})` : ""}`);

    // === Auto-insights mode ===
    if (mode === "insights") {
      const insights = await generateInsights(uploadId, aiConfig);
      return jsonResponse({ response: JSON.stringify(insights) });
    }

    // === Chat mode ===
    const latestQuestion = [...messages].reverse().find((m: any) => m.role !== "assistant")?.content?.trim();
    if (!latestQuestion) return jsonResponse({ error: "Please ask a question.", retryable: false });

    const forecastMode = isForecastQuestion(latestQuestion);
    const conversationContext = buildConversationContext(messages);
    console.log(`Question: "${latestQuestion}" | forecast: ${forecastMode} | hasContext: ${!!conversationContext}`);

    // Stage 1: Generate SQL
    const sqlPrompt = buildSqlSystemPrompt(uploadId, forecastMode, conversationContext);
    const rawSql = await callLLM(aiConfig, sqlPrompt, latestQuestion, 0);
    const sql = cleanSqlResponse(rawSql);
    console.log("Generated SQL:", sql);

    const validation = validateSql(sql);
    if (!validation.valid) {
      console.error("SQL validation failed:", validation.error, sql);
      return jsonResponse({ response: `I couldn't generate a valid query. ${validation.error} Please try rephrasing.` });
    }
    if (!sql.toLowerCase().includes(uploadId.toLowerCase())) {
      console.error("SQL missing upload_id filter");
      return jsonResponse({ response: "I couldn't scope the query to your session. Please try again." });
    }

    // Stage 2: Execute SQL
    const { rows, error: queryError } = await executeQuery(sql);
    if (queryError) {
      console.error("Query error, retrying:", queryError);
      const retryPrompt = `The SQL query failed with error: "${queryError}".\nOriginal question: "${latestQuestion}"\nFailed SQL: ${sql}\nFix the SQL query.`;
      const retrySql = cleanSqlResponse(await callLLM(aiConfig, sqlPrompt, retryPrompt, 0));
      const retryVal = validateSql(retrySql);
      if (retryVal.valid && retrySql.toLowerCase().includes(uploadId.toLowerCase())) {
        const retryResult = await executeQuery(retrySql);
        if (!retryResult.error) {
          const fmt = await callLLM(aiConfig, forecastMode ? FORECAST_SYSTEM_PROMPT : FORMAT_SYSTEM_PROMPT,
            `Question: ${latestQuestion}\n\nData (${retryResult.rows.length} rows):\n${JSON.stringify(retryResult.rows, null, 2)}`, 0.2);
          return jsonResponse({ response: fmt });
        }
      }
      return jsonResponse({ response: "I had trouble running that query. Please try rephrasing your question." });
    }

    if (!rows.length) {
      return jsonResponse({ response: "No data found for that query. Try broadening your filters or rephrasing." });
    }

    // Stage 3: Format with the appropriate prompt
    const formatPrompt = forecastMode ? FORECAST_SYSTEM_PROMPT : FORMAT_SYSTEM_PROMPT;
    const formatted = await callLLM(
      aiConfig,
      formatPrompt,
      `Question: ${latestQuestion}\n\nData (${rows.length} rows):\n${JSON.stringify(rows, null, 2)}`,
      0.2
    );

    return jsonResponse({ response: formatted });

  } catch (e) {
    if (e instanceof Error && e.message === "RATE_LIMIT") {
      return jsonResponse({ error: "AI service is busy. Wait a moment and try again.", retryable: true });
    }
    if (e instanceof Error && e.message === "CREDITS_EXHAUSTED") {
      return jsonResponse({ error: "AI credits exhausted. Please check your API quota.", retryable: false });
    }
    console.error("ai-chat error:", e);
    return jsonResponse({ error: e instanceof Error ? e.message : "Unknown error", retryable: false });
  }
});
