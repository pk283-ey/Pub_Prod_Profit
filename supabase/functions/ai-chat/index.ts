import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const INSIGHTS_SYSTEM = `You are a senior pharma finance analyst. Analyse the following aggregated sales and margin data and produce exactly 4 concise insights. Each insight must be 2 sentences maximum. Cover: (1) overall performance vs budget, (2) best and worst performing therapy areas or dosage forms, (3) margin trend month-on-month, (4) one notable outlier or risk. Return ONLY a JSON array of 4 strings. No markdown, no preamble, no explanation.`;

const CHAT_SYSTEM = `You are a senior pharma finance analyst assistant embedded in a product profitability dashboard.

You have FULL access to the user's uploaded data stored in the database. The data context provided includes:
- "columns": the full list of column names from the uploaded Excel file
- "total_rows": total number of data rows
- "unique_dimension_values": all unique values for key dimension columns (therapy areas, products, regions, SBUs, etc.)
- "aggregated_kpis": total sales, margin, budget achievement
- "top_therapy_areas": top performing therapy areas by sales
- "month_trend": month-by-month sales and margin data
- "sample_rows": a sample of raw data rows showing actual values and structure
- "all_data_summary": aggregated breakdowns by key dimensions with row counts, total sales, and margin

When asked about columns, data structure, or what data you have access to, refer to the "columns" field — these are the exact columns from the uploaded Excel.
When asked about specific products, therapy areas, brands, etc., use the "unique_dimension_values" and "all_data_summary" fields.
Answer questions accurately using the data context provided. For forecasting questions, extrapolate from visible month-on-month trends.
If asked something truly outside the data scope, say so clearly — never fabricate numbers.
Format multi-part answers with short bullet points.`;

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

function buildServerContext(rows: Record<string, unknown>[]) {
  if (!rows.length) return { total_rows: 0, columns: [] };

  const columns = Object.keys(rows[0]).filter(c => c !== "id" && c !== "uploaded_at");

  // Unique dimension values
  const dimCols = ["therapy_area", "product_group", "brand_group", "dosage_form", "scenario", "region", "country", "sbu", "division", "segment", "sales_channel", "platform", "acute_chronic", "sku_desc", "api_name", "manufacturing_source"];
  const uniqueValues: Record<string, string[]> = {};
  dimCols.forEach(col => {
    const vals = [...new Set(rows.map(r => r[col] as string).filter(Boolean))];
    if (vals.length > 0) uniqueValues[col] = vals.slice(0, 50);
  });

  // KPIs
  const numVal = (r: Record<string, unknown>, k: string) => Number(r[k]) || 0;
  const totalSales = rows.reduce((s, r) => s + numVal(r, "sales"), 0);
  const totalMargin = rows.reduce((s, r) => s + numVal(r, "margin"), 0);
  const budgetRows = rows.filter(r => r.scenario === "Budgeted");
  const budgetSales = budgetRows.reduce((s, r) => s + numVal(r, "sales"), 0);

  // Therapy area breakdown
  const taMap = new Map<string, { sales: number; margin: number; count: number }>();
  rows.forEach(r => {
    const ta = r.therapy_area as string;
    if (!ta) return;
    const ex = taMap.get(ta) || { sales: 0, margin: 0, count: 0 };
    ex.sales += numVal(r, "sales");
    ex.margin += numVal(r, "margin");
    ex.count++;
    taMap.set(ta, ex);
  });

  // Product group breakdown
  const pgMap = new Map<string, { sales: number; margin: number; count: number }>();
  rows.forEach(r => {
    const pg = r.product_group as string;
    if (!pg) return;
    const ex = pgMap.get(pg) || { sales: 0, margin: 0, count: 0 };
    ex.sales += numVal(r, "sales");
    ex.margin += numVal(r, "margin");
    ex.count++;
    pgMap.set(pg, ex);
  });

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

  const toSorted = (map: Map<string, { sales: number; margin: number; count?: number }>) =>
    Array.from(map.entries())
      .map(([name, v]) => ({ name, sales: Math.round(v.sales), margin: Math.round(v.margin), margin_pct: v.sales ? Math.round((v.margin / v.sales) * 10000) / 100 : 0, rows: (v as any).count || undefined }))
      .sort((a, b) => b.sales - a.sales);

  return {
    total_rows: rows.length,
    columns,
    aggregated_kpis: {
      total_sales: Math.round(totalSales),
      total_margin: Math.round(totalMargin),
      margin_pct: totalSales ? Math.round((totalMargin / totalSales) * 10000) / 100 : 0,
      budget_sales: Math.round(budgetSales),
      budget_achievement_pct: budgetSales ? Math.round((totalSales / budgetSales) * 10000) / 100 : 0,
    },
    top_therapy_areas: toSorted(taMap),
    all_data_summary: {
      by_therapy_area: toSorted(taMap),
      by_product_group: toSorted(pgMap),
    },
    month_trend: Array.from(monthMap.entries()).map(([m, v]) => ({
      month: m, sales: Math.round(v.sales), margin: Math.round(v.margin),
      margin_pct: v.sales ? Math.round((v.margin / v.sales) * 10000) / 100 : 0,
    })),
    unique_dimension_values: uniqueValues,
    sample_rows: rows.slice(0, 5),
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages, dataContext, mode, uploadId } = await req.json();
    const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY");
    if (!ANTHROPIC_API_KEY) {
      return new Response(JSON.stringify({ error: "ANTHROPIC_API_KEY not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // If uploadId provided, fetch full data from DB; otherwise use client-provided context
    let context = dataContext;
    if (uploadId) {
      const rows = await fetchAllData(uploadId);
      if (rows.length > 0) {
        context = buildServerContext(rows);
      }
    }

    const systemPrompt = mode === "insights"
      ? `${INSIGHTS_SYSTEM}\n\nData context:\n${JSON.stringify(context)}`
      : `${CHAT_SYSTEM}\n\nData context:\n${JSON.stringify(context)}`;

    const anthropicMessages = messages.map((m: { role: string; content: string }) => ({
      role: m.role,
      content: m.content,
    }));

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1024,
        system: systemPrompt,
        messages: anthropicMessages,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Anthropic API error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited. Please try again in a moment." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      
      return new Response(JSON.stringify({ error: `API error: ${response.status}` }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const result = await response.json();
    const content = result.content?.[0]?.text || "";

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
