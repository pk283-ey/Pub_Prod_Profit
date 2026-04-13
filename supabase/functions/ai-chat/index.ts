import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const COLUMN_METADATA = [
  { column: "sbu", description: "Strategic Business Unit", notes: "Primary org grouping" },
  { column: "region", description: "Geographic region" },
  { column: "country", description: "Country of sale" },
  { column: "sku_code", description: "Unique product identifier" },
  { column: "sku_desc", description: "Full product name with strength & pack details", notes: "Most granular product level. Use for Top N product queries." },
  { column: "product_group", description: "Product family grouping" },
  { column: "brand_group", description: "Brand family grouping" },
  { column: "therapy_area", description: "Therapeutic category (Inhalation, Oncology, CNS etc.)", notes: "Key analytical dimension" },
  { column: "api_name", description: "Active Pharmaceutical Ingredient" },
  { column: "dosage_form", description: "Drug form (Tablet, Capsule, Injection etc.)" },
  { column: "division", description: "Business division" },
  { column: "segment", description: "Market segment" },
  { column: "sales_channel", description: "Distribution channel" },
  { column: "scenario", description: "Actuals or Budgeted", notes: "Default to Actuals unless user specifies Budget" },
  { column: "month_name", description: "Month name (January, February...)" },
  { column: "month_num", description: "Month number 1-12" },
  { column: "fiscal_year", description: "Fiscal year" },
  { column: "fiscal_quarter", description: "FQ1-FQ4" },
  { column: "sales", description: "Net sales revenue", notes: "Primary revenue metric. SUM to aggregate." },
  { column: "cogm", description: "Cost of Goods Manufactured" },
  { column: "margin", description: "Gross margin (Sales - COGM)", notes: "Margin% = (margin/sales)*100" },
  { column: "sales_volume", description: "Units sold" },
  { column: "acute_chronic", description: "Acute or Chronic condition" },
  { column: "platform", description: "Technology platform" },
  { column: "npl_inline", description: "New Product Launch vs Inline" },
  { column: "manufacturing_source", description: "Manufacturing plant" },
  { column: "currency", description: "Currency code" },
  { column: "packsize", description: "Units per pack" },
  { column: "packtype", description: "Packaging type" },
  { column: "strength_mg", description: "Drug strength in mg" },
];

const BUSINESS_CONTEXT = `This is a pharmaceutical company's sales dataset.
- Each row = one product-month-scenario combination.
- "Actuals" = real sales; "Budgeted" = planned numbers.
- To get Top N products by sales: GROUP BY sku_desc, SUM(sales), ORDER DESC.
- Margin% = (margin / sales) * 100.
- Always SUM numeric cols (sales, margin, cogm, sales_volume) when aggregating.
- SKU Desc is most granular; Product Group and Brand Group are higher levels.
- Therapy Area is a key dimension users frequently filter by.`;

const INSIGHTS_SYSTEM = `You are a senior pharma finance analyst. Analyse the data and produce exactly 4 concise insights. Each insight: 2 sentences max. Cover: (1) overall performance, (2) best/worst therapy areas, (3) margin trends, (4) one notable outlier. Return ONLY a JSON array of 4 strings. No markdown, no code fences, just the JSON array.`;

const CHAT_SYSTEM = `You are a senior pharma data analyst. You have the COMPLETE uploaded dataset pre-aggregated for you.

COLUMN REFERENCE:
${COLUMN_METADATA.map(c => `- ${c.column}: ${c.description}${c.notes ? ` [${c.notes}]` : ''}`).join('\n')}

BUSINESS CONTEXT:
${BUSINESS_CONTEXT}

DATA YOU HAVE:
- aggregations.by_sku_desc: ALL SKUs with sales, margin, cogm, volume, margin_pct (sorted by sales DESC)
- aggregations.by_therapy_area, by_product_group, by_brand_group, by_region, by_country, by_dosage_form, by_sbu, by_scenario, by_sales_channel
- sku_by_therapy_area: EVERY SKU broken down by therapy area with sales, margin, margin_pct (sorted by sales DESC)
- unique_dimension_values: all unique values for each dimension column
- sample_rows: 5 raw rows showing all columns

RULES:
- For "Top N SKU under Therapy Area X": filter sku_by_therapy_area where therapy_area matches, take top N.
- For "Top N products by sales": use by_sku_desc, take top N.
- For therapy area totals: use by_therapy_area.
- Format answers as concise bullet points.
- Use markdown tables for ranked data or comparisons.
- Show numbers formatted with commas (e.g. 1,234,567).
- Calculate Margin% as (margin/sales)*100 when showing profitability.
- Default to "Actuals" scenario unless user specifies otherwise.
- NEVER say you don't have access. You have the complete dataset.
- NEVER fabricate numbers. Use only data from the provided aggregations.`;

async function fetchAllData(uploadId: string) {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const sb = createClient(supabaseUrl, supabaseKey);

  const allRows: Record<string, unknown>[] = [];
  let from = 0;
  const pageSize = 1000;

  while (true) {
    const { data: chunk, error } = await sb
      .from("product_data")
      .select("*")
      .eq("upload_id", uploadId)
      .range(from, from + pageSize - 1);

    if (error) { console.error("DB error:", error); break; }
    if (chunk) allRows.push(...chunk);
    if (!chunk || chunk.length < pageSize) break;
    from += pageSize;
  }

  return allRows;
}

function buildContext(rows: Record<string, unknown>[]) {
  if (!rows.length) return { total_rows: 0, columns: [] };

  const skipCols = new Set(["id", "uploaded_at", "upload_id"]);
  const columns = Object.keys(rows[0]).filter(c => !skipCols.has(c));
  const numVal = (r: Record<string, unknown>, k: string) => Number(r[k]) || 0;

  const aggregate = (dimCol: string) => {
    const map = new Map<string, { sales: number; margin: number; cogm: number; volume: number; count: number }>();
    rows.forEach(r => {
      const key = String(r[dimCol] || "(blank)").trim();
      const ex = map.get(key) || { sales: 0, margin: 0, cogm: 0, volume: 0, count: 0 };
      ex.sales += numVal(r, "sales");
      ex.margin += numVal(r, "margin");
      ex.cogm += numVal(r, "cogm");
      ex.volume += numVal(r, "sales_volume");
      ex.count++;
      map.set(key, ex);
    });
    return Array.from(map.entries())
      .map(([name, v]) => ({
        name, sales: Math.round(v.sales), margin: Math.round(v.margin),
        cogm: Math.round(v.cogm), volume: Math.round(v.volume), rows: v.count,
        margin_pct: v.sales ? Math.round((v.margin / v.sales) * 10000) / 100 : 0,
      }))
      .sort((a, b) => b.sales - a.sales);
  };

  const skuByTA = new Map<string, { sales: number; margin: number; cogm: number; count: number }>();
  rows.forEach(r => {
    const ta = String(r.therapy_area || "").trim();
    const sku = String(r.sku_desc || "").trim();
    if (!ta || !sku) return;
    const key = `${ta}|||${sku}`;
    const ex = skuByTA.get(key) || { sales: 0, margin: 0, cogm: 0, count: 0 };
    ex.sales += numVal(r, "sales");
    ex.margin += numVal(r, "margin");
    ex.cogm += numVal(r, "cogm");
    ex.count++;
    skuByTA.set(key, ex);
  });
  const skuByTAList = Array.from(skuByTA.entries())
    .map(([key, v]) => {
      const [therapy_area, sku_desc] = key.split("|||");
      return {
        therapy_area, sku_desc, sales: Math.round(v.sales), margin: Math.round(v.margin),
        margin_pct: v.sales ? Math.round((v.margin / v.sales) * 10000) / 100 : 0,
      };
    })
    .sort((a, b) => b.sales - a.sales);

  const dimCols = ["therapy_area", "product_group", "brand_group", "dosage_form", "scenario", "region", "country", "sbu", "division", "segment", "sales_channel", "acute_chronic"];
  const uniqueValues: Record<string, string[]> = {};
  dimCols.forEach(col => {
    const vals = [...new Set(rows.map(r => String(r[col] || "").trim()).filter(Boolean))];
    if (vals.length > 0) uniqueValues[col] = vals;
  });

  return {
    total_rows: rows.length,
    columns,
    unique_dimension_values: uniqueValues,
    aggregations: {
      by_therapy_area: aggregate("therapy_area"),
      by_product_group: aggregate("product_group"),
      by_sku_desc: aggregate("sku_desc"),
      by_brand_group: aggregate("brand_group"),
      by_region: aggregate("region"),
      by_country: aggregate("country"),
      by_dosage_form: aggregate("dosage_form"),
      by_sbu: aggregate("sbu"),
      by_scenario: aggregate("scenario"),
      by_sales_channel: aggregate("sales_channel"),
    },
    sku_by_therapy_area: skuByTAList,
    sample_rows: rows.slice(0, 5),
  };
}

const contextCache = new Map<string, { context: unknown; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000;

async function getContext(uploadId: string) {
  const cached = contextCache.get(uploadId);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    console.log(`Using cached context for ${uploadId}`);
    return cached.context;
  }
  const rows = await fetchAllData(uploadId);
  console.log(`Fetched ${rows.length} rows for upload ${uploadId}`);
  if (rows.length > 0) {
    const context = buildContext(rows);
    contextCache.set(uploadId, { context, timestamp: Date.now() });
    return context;
  }
  return null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages, dataContext, mode, uploadId } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "LOVABLE_API_KEY not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let context = dataContext;
    if (uploadId) {
      const fetched = await getContext(uploadId);
      if (fetched) context = fetched;
    }

    const contextJson = JSON.stringify(context);
    console.log(`Context JSON size: ${contextJson.length} chars`);

    const systemPrompt = mode === "insights"
      ? `${INSIGHTS_SYSTEM}\n\nData:\n${contextJson}`
      : `${CHAT_SYSTEM}\n\nDataset (${context?.total_rows || 0} rows):\n${contextJson}`;

    const gatewayMessages = [
      { role: "system", content: systemPrompt },
      ...messages.map((m: { role: string; content: string }) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content,
      })),
    ];

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: gatewayMessages,
        stream: false,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI Gateway error:", response.status, errorText);

      if (response.status === 429) {
        return new Response(JSON.stringify({ 
          error: "The AI service is temporarily busy. Please wait a moment and try again.",
          retryable: true 
        }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (response.status === 402) {
        return new Response(JSON.stringify({ 
          error: "AI credits exhausted. Please add funds in Settings > Workspace > Usage.",
          retryable: false 
        }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ error: `AI service error: ${response.status}` }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const result = await response.json();
    const content = result.choices?.[0]?.message?.content || "";

    return new Response(JSON.stringify({ response: content }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("ai-chat error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
