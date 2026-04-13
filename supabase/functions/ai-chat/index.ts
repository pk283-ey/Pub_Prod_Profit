import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const INSIGHTS_SYSTEM = `You are a senior pharma finance analyst. Analyse the following aggregated sales and margin data and produce exactly 4 concise insights. Each insight must be 2 sentences maximum. Cover: (1) overall performance vs budget, (2) best and worst performing therapy areas or dosage forms, (3) margin trend month-on-month, (4) one notable outlier or risk. Return ONLY a JSON array of 4 strings. No markdown, no preamble, no explanation.`;

const CHAT_SYSTEM = `You are a senior pharma data analyst assistant. You have FULL access to the user's uploaded Excel dataset stored in the database.

IMPORTANT RULES:
- You have access to ALL rows and ALL columns from the uploaded Excel file.
- The "full_data" field contains EVERY row from the dataset. Use it to answer ANY question accurately.
- When asked about columns, list the exact column names from the "columns" field.
- When asked for Top/Bottom N, compute from the full_data array — do NOT guess or approximate.
- Format responses as concise bullet points, not paragraphs.
- Include markdown tables when showing ranked data, comparisons, or multi-column results.
- Never say you don't have access to the data — you have the complete dataset.
- Never fabricate numbers — compute them from the data provided.
- If the dataset is too large and provided as aggregated summaries, use those summaries.`;

async function fetchAllData(uploadId: string) {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const sb = createClient(supabaseUrl, supabaseKey);

  const allRows: Record<string, unknown>[] = [];
  let from = 0;
  const pageSize = 1000;
  let hasMore = true;

  while (hasMore) {
    const { data: chunk, error } = await sb
      .from("product_data")
      .select("*")
      .eq("upload_id", uploadId)
      .range(from, from + pageSize - 1);

    if (error) { console.error("DB error:", error); break; }
    if (chunk) allRows.push(...chunk);
    hasMore = chunk?.length === pageSize;
    from += pageSize;
  }

  return allRows;
}

function buildContext(rows: Record<string, unknown>[]) {
  if (!rows.length) return { total_rows: 0, columns: [] };

  const skipCols = new Set(["id", "uploaded_at", "upload_id"]);
  const columns = Object.keys(rows[0]).filter(c => !skipCols.has(c));

  const numVal = (r: Record<string, unknown>, k: string) => Number(r[k]) || 0;

  // For datasets <= 5000 rows, send all data; otherwise send aggregations
  if (rows.length <= 5000) {
    // Send full data with only relevant columns
    const fullData = rows.map(r => {
      const obj: Record<string, unknown> = {};
      columns.forEach(c => { obj[c] = r[c]; });
      return obj;
    });
    return { total_rows: rows.length, columns, full_data: fullData };
  }

  // For large datasets, send comprehensive aggregations
  const dimCols = ["therapy_area", "product_group", "brand_group", "dosage_form", "scenario", "region", "country", "sbu", "division", "segment", "sales_channel", "platform", "acute_chronic", "sku_desc", "api_name", "manufacturing_source"];
  const uniqueValues: Record<string, string[]> = {};
  dimCols.forEach(col => {
    const vals = [...new Set(rows.map(r => r[col] as string).filter(Boolean))];
    if (vals.length > 0) uniqueValues[col] = vals;
  });

  // Aggregations by key dimensions
  const aggregate = (dimCol: string) => {
    const map = new Map<string, { sales: number; margin: number; cogm: number; volume: number; count: number }>();
    rows.forEach(r => {
      const key = (r[dimCol] as string) || "(blank)";
      const ex = map.get(key) || { sales: 0, margin: 0, cogm: 0, volume: 0, count: 0 };
      ex.sales += numVal(r, "sales");
      ex.margin += numVal(r, "margin");
      ex.cogm += numVal(r, "cogm");
      ex.volume += numVal(r, "sales_volume");
      ex.count++;
      map.set(key, ex);
    });
    return Array.from(map.entries())
      .map(([name, v]) => ({ name, sales: Math.round(v.sales), margin: Math.round(v.margin), cogm: Math.round(v.cogm), volume: Math.round(v.volume), rows: v.count, margin_pct: v.sales ? Math.round((v.margin / v.sales) * 10000) / 100 : 0 }))
      .sort((a, b) => b.sales - a.sales);
  };

  // Cross-dimension: SKU by therapy area
  const skuByTA = new Map<string, { sales: number; margin: number; count: number }>();
  rows.forEach(r => {
    const key = `${r.therapy_area || "?"}|||${r.sku_desc || "?"}`;
    const ex = skuByTA.get(key) || { sales: 0, margin: 0, count: 0 };
    ex.sales += numVal(r, "sales");
    ex.margin += numVal(r, "margin");
    ex.count++;
    skuByTA.set(key, ex);
  });
  const skuByTAList = Array.from(skuByTA.entries())
    .map(([key, v]) => {
      const [ta, sku] = key.split("|||");
      return { therapy_area: ta, sku_desc: sku, sales: Math.round(v.sales), margin: Math.round(v.margin), margin_pct: v.sales ? Math.round((v.margin / v.sales) * 10000) / 100 : 0 };
    })
    .sort((a, b) => b.sales - a.sales);

  // Month trend
  const monthMap = new Map<string, { sales: number; margin: number }>();
  rows.filter(r => r.scenario !== "Budgeted").forEach(r => {
    const m = r.month_name as string;
    if (!m) return;
    const ex = monthMap.get(m) || { sales: 0, margin: 0 };
    ex.sales += numVal(r, "sales");
    ex.margin += numVal(r, "margin");
    monthMap.set(m, ex);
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
    },
    sku_by_therapy_area: skuByTAList.slice(0, 200),
    month_trend: Array.from(monthMap.entries()).map(([m, v]) => ({
      month: m, sales: Math.round(v.sales), margin: Math.round(v.margin),
      margin_pct: v.sales ? Math.round((v.margin / v.sales) * 10000) / 100 : 0,
    })),
    sample_rows: rows.slice(0, 10),
  };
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

    // Fetch full data from DB
    let context = dataContext;
    if (uploadId) {
      const rows = await fetchAllData(uploadId);
      if (rows.length > 0) {
        context = buildContext(rows);
      }
    }

    const systemPrompt = mode === "insights"
      ? `${INSIGHTS_SYSTEM}\n\nData context:\n${JSON.stringify(context)}`
      : `${CHAT_SYSTEM}\n\nData context:\n${JSON.stringify(context)}`;

    const apiMessages = [
      { role: "system", content: systemPrompt },
      ...messages.map((m: { role: string; content: string }) => ({
        role: m.role,
        content: m.content,
      })),
    ];

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: apiMessages,
        max_tokens: 2048,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);

      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited. Please try again in a moment." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add funds." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ error: `API error: ${response.status}` }), {
        status: 500,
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
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
