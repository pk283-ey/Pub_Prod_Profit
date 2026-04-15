import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const AI_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const AI_MODEL = "google/gemini-2.5-flash";

const TABLE_SCHEMA = `
Table: public.product_data
Columns:
  -- Organizational --
  source_name TEXT, data_source TEXT, reported_sbu TEXT, sbu TEXT (Strategic Business Unit),
  region TEXT, country TEXT, sales_entity TEXT, currency TEXT
  -- Product --
  sku_code TEXT (unique product ID), sku_desc TEXT (full product name),
  local_code_ndc TEXT, division TEXT, product_group TEXT, brand_group TEXT,
  therapy_area TEXT (e.g. Inhalation, Oncology, Derma), manufacturing_source TEXT,
  strength_mg TEXT, api_name TEXT (Active Pharmaceutical Ingredient), dosage_form TEXT
  -- Classification --
  tag_category TEXT, platform TEXT, packsize TEXT, packtype TEXT,
  npl_inline TEXT, launch_year_date TEXT, acute_chronic TEXT,
  copa_division TEXT, segment TEXT, sales_channel TEXT
  -- Time --
  scenario TEXT (Actuals | Budgeted | Latest Estimate),
  month_text TEXT (contains raw numeric date serials — DO NOT use for filtering),
  month_name TEXT (abbreviated: Jan, Feb, Mar, Apr, May, Jun, Jul, Aug, Sep, Oct, Nov, Dec — always use this for month filtering),
  month_num INT (1-12), year INT, fiscal_year INT, fiscal_quarter TEXT (FQ1-FQ4)
  -- Metrics (always SUM when aggregating) --
  sales NUMERIC (net sales revenue), cogm NUMERIC (cost of goods manufactured),
  margin NUMERIC (= sales - cogm), sales_volume NUMERIC (units sold)
  -- System --
  id BIGINT PK, upload_id UUID (session scope), uploaded_at TIMESTAMPTZ

Known distinct values:
  therapy_area: Antibiotic, Cardiovascular, Derma, Hormone, Inhalation, Injectables, Ophthalmics, Opioid Induced Constipation, Oral Solids/Liquids, Osteoarthritis
  scenario: Actuals, Budgeted, Latest Estimate
  sbu: US

Business rules:
  - Each row = one product-month-scenario combination
  - Margin % = (margin / NULLIF(sales, 0)) * 100
  - Default to scenario = 'Actuals' unless user specifies otherwise
  - SKU Desc is the most granular product level
`;

function buildSqlSystemPrompt(uploadId: string): string {
  return `You are a SQL query generator for a pharmaceutical sales database.

${TABLE_SCHEMA}

CRITICAL RULES:
1. Output ONLY a single PostgreSQL SELECT query. No explanation, no markdown, no code fences.
2. ALWAYS include: WHERE upload_id = '${uploadId}'
3. For aggregations, always use SUM() for sales, margin, cogm, sales_volume.
4. Use GROUP BY when aggregating across dimensions.
5. Use ORDER BY to sort results meaningfully (e.g. DESC for top-N, ASC for bottom-N).
6. Add LIMIT (max 200) for ranked queries.
7. For "top N" questions default to N=10 if not specified.
8. For margin %, compute: ROUND((SUM(margin) / NULLIF(SUM(sales), 0)) * 100, 2) AS margin_pct
9. Column names in output should be human-readable using AS aliases.
10. Text comparisons should be case-insensitive: use ILIKE or lower().
11. If the user asks about "products", use sku_desc. If "product group", use product_group.
12. Default to scenario = 'Actuals' unless user mentions budget/budgeted/latest estimate.
13. NEVER filter on month_text — it contains numeric serials. Use month_name and year instead.
14. month_name uses 3-letter abbreviations: Jan, Feb, Mar, Apr, May, Jun, Jul, Aug, Sep, Oct, Nov, Dec.`;
}

const FORMAT_SYSTEM_PROMPT = `You are a data analyst presenting query results.
Format the data as a concise answer with:
- A brief one-line summary
- A markdown table if there are multiple rows
- Key numbers in bold
Do NOT add any data that is not in the results. Do NOT estimate or approximate.
If results are empty, say "No data found for this query."
Keep the response under 500 words.`;

function validateSql(sql: string): { valid: boolean; error?: string } {
  const normalized = sql.trim().replace(/\s+/g, " ").toLowerCase();

  if (!normalized.startsWith("select ")) {
    return { valid: false, error: "Only SELECT queries are allowed." };
  }

  const forbidden = /\b(insert|update|delete|drop|alter|truncate|create|grant|revoke|execute|copy)\b/i;
  if (forbidden.test(normalized)) {
    return { valid: false, error: "Query contains forbidden operations." };
  }

  // Must reference product_data
  if (!normalized.includes("product_data")) {
    return { valid: false, error: "Query must reference the product_data table." };
  }

  // Block other tables/schemas
  if (/\b(upload_sessions|auth\.|storage\.|pg_catalog|information_schema)\b/i.test(normalized)) {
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
  apiKey: string,
  systemPrompt: string,
  userMessage: string,
  temperature = 0
): Promise<string> {
  const response = await fetch(AI_GATEWAY_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: AI_MODEL,
      temperature,
      stream: false,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("AI error:", response.status, errorText);
    if (response.status === 429) throw new Error("RATE_LIMIT");
    if (response.status === 402) throw new Error("CREDITS_EXHAUSTED");
    throw new Error(`AI error: ${response.status}`);
  }

  const result = await response.json();
  return result.choices?.[0]?.message?.content?.trim() || "";
}

async function executeQuery(sql: string): Promise<{ rows: Record<string, unknown>[]; error?: string }> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const sb = createClient(supabaseUrl, supabaseKey);

  try {
    const { data, error } = await sb.rpc("execute_readonly_query", { query_text: sql });
    if (error) {
      console.error("RPC error:", error);
      return { rows: [], error: error.message };
    }
    return { rows: Array.isArray(data) ? data : [] };
  } catch (e) {
    console.error("Query execution error:", e);
    return { rows: [], error: e instanceof Error ? e.message : "Unknown error" };
  }
}

async function generateInsights(uploadId: string): Promise<string[]> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const sb = createClient(supabaseUrl, supabaseKey);

  const queries = {
    overview: `SELECT COUNT(*) as total_rows, COUNT(DISTINCT sku_desc) as products, COUNT(DISTINCT therapy_area) as therapy_areas, ROUND(SUM(sales)::numeric, 0) as total_sales, ROUND(SUM(margin)::numeric, 0) as total_margin FROM product_data WHERE upload_id = '${uploadId}' AND scenario = 'Actuals'`,
    topTherapy: `SELECT therapy_area, ROUND(SUM(sales)::numeric, 0) as sales FROM product_data WHERE upload_id = '${uploadId}' AND scenario = 'Actuals' AND therapy_area IS NOT NULL GROUP BY therapy_area ORDER BY sales DESC LIMIT 3`,
    marginOutlier: `SELECT sku_desc, ROUND((SUM(margin) / NULLIF(SUM(sales), 0)) * 100, 1) as margin_pct FROM product_data WHERE upload_id = '${uploadId}' AND scenario = 'Actuals' AND sales IS NOT NULL GROUP BY sku_desc HAVING SUM(sales) > 0 ORDER BY margin_pct ASC LIMIT 1`,
  };

  const insights: string[] = [];

  try {
    for (const [key, sql] of Object.entries(queries)) {
      const { data, error } = await sb.rpc("execute_readonly_query", { query_text: sql });
      if (error) { console.error(`Insight ${key} error:`, error); continue; }
      const rows = Array.isArray(data) ? data : [];
      if (!rows.length) continue;

      if (key === "overview") {
        const r = rows[0] as Record<string, number>;
        insights.push(`Dataset has ${r.products} products across ${r.therapy_areas} therapy areas with total Actuals sales of $${(r.total_sales || 0).toLocaleString()} and margin of $${(r.total_margin || 0).toLocaleString()}.`);
      } else if (key === "topTherapy") {
        const names = rows.map((r: any) => r.therapy_area).join(", ");
        insights.push(`Top therapy areas by sales: ${names}.`);
      } else if (key === "marginOutlier") {
        const r = rows[0] as Record<string, any>;
        insights.push(`Lowest margin % SKU: "${r.sku_desc}" at ${r.margin_pct}%.`);
      }
    }
  } catch (e) {
    console.error("Insights error:", e);
  }

  if (!insights.length) {
    insights.push("Upload data and ask questions to get AI-powered insights.");
  }

  return insights;
}

function cleanSqlResponse(raw: string): string {
  // Strip markdown code fences if present
  let sql = raw.trim();
  sql = sql.replace(/^```(?:sql)?\s*\n?/i, "").replace(/\n?```\s*$/i, "");
  sql = sql.trim();
  // Remove trailing semicolons
  sql = sql.replace(/;\s*$/, "");
  return sql;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages = [], mode, uploadId } = await req.json();

    if (!uploadId) {
      return jsonResponse({ error: "Upload session is required.", retryable: false });
    }

    // === Auto-insights mode ===
    if (mode === "insights") {
      const insights = await generateInsights(uploadId);
      return jsonResponse({ response: JSON.stringify(insights) });
    }

    // === Chat mode ===
    const latestQuestion = [...messages].reverse().find((m: any) => m.role !== "assistant")?.content?.trim();
    if (!latestQuestion) {
      return jsonResponse({ error: "Please ask a question.", retryable: false });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return jsonResponse({ error: "AI service not configured.", retryable: false }, 500);
    }

    // Stage 1: Generate SQL
    console.log("Generating SQL for:", latestQuestion);
    const rawSql = await callLLM(LOVABLE_API_KEY, buildSqlSystemPrompt(uploadId), latestQuestion);
    const sql = cleanSqlResponse(rawSql);
    console.log("Generated SQL:", sql);

    // Validate
    const validation = validateSql(sql);
    if (!validation.valid) {
      console.error("SQL validation failed:", validation.error, "SQL:", sql);
      return jsonResponse({
        response: `I couldn't generate a valid query for that question. ${validation.error} Please try rephrasing.`,
      });
    }

    // Ensure upload_id filter is present
    if (!sql.toLowerCase().includes(uploadId.toLowerCase())) {
      console.error("SQL missing upload_id filter");
      return jsonResponse({
        response: "I couldn't scope the query to your data session. Please try again.",
      });
    }

    // Stage 2: Execute SQL
    const { rows, error: queryError } = await executeQuery(sql);
    if (queryError) {
      console.error("Query execution error:", queryError);
      // Retry once with error context
      const retryPrompt = `The previous SQL query failed with error: "${queryError}". 
Original question: "${latestQuestion}"
Failed query: ${sql}
Please fix the SQL query.`;
      const retrySql = cleanSqlResponse(await callLLM(LOVABLE_API_KEY, buildSqlSystemPrompt(uploadId), retryPrompt));
      const retryValidation = validateSql(retrySql);
      if (retryValidation.valid && retrySql.toLowerCase().includes(uploadId.toLowerCase())) {
        const retryResult = await executeQuery(retrySql);
        if (!retryResult.error) {
          const formatted = await callLLM(
            LOVABLE_API_KEY,
            FORMAT_SYSTEM_PROMPT,
            `Question: ${latestQuestion}\n\nSQL Result (${retryResult.rows.length} rows):\n${JSON.stringify(retryResult.rows, null, 2)}`,
            0.1
          );
          return jsonResponse({ response: formatted });
        }
      }
      return jsonResponse({
        response: "I had trouble querying the database. Please try rephrasing your question.",
      });
    }

    if (!rows.length) {
      return jsonResponse({
        response: "No data found for that query. Try broadening your filters or rephrasing the question.",
      });
    }

    // Stage 3: Format results
    const formatted = await callLLM(
      LOVABLE_API_KEY,
      FORMAT_SYSTEM_PROMPT,
      `Question: ${latestQuestion}\n\nSQL Result (${rows.length} rows):\n${JSON.stringify(rows, null, 2)}`,
      0.1
    );

    return jsonResponse({ response: formatted });
  } catch (e) {
    if (e instanceof Error && e.message === "RATE_LIMIT") {
      return jsonResponse({
        error: "AI service is temporarily busy. Please wait a moment and try again.",
        retryable: true,
      });
    }
    if (e instanceof Error && e.message === "CREDITS_EXHAUSTED") {
      return jsonResponse({
        error: "AI credits exhausted. Please add funds in Settings > Workspace > Usage.",
        retryable: false,
      });
    }
    console.error("ai-chat error:", e);
    return jsonResponse({ error: e instanceof Error ? e.message : "Unknown error", retryable: false });
  }
});
