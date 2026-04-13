import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const INSIGHTS_SYSTEM = `You are a senior pharma finance analyst. Analyse the following aggregated sales and margin data and produce exactly 4 concise insights. Each insight must be 2 sentences maximum. Cover: (1) overall performance vs budget, (2) best and worst performing therapy areas or dosage forms, (3) margin trend month-on-month, (4) one notable outlier or risk. Return ONLY a JSON array of 4 strings. No markdown, no preamble, no explanation.`;

const CHAT_SYSTEM = `You are a senior pharma finance analyst assistant embedded in a product profitability dashboard. You have access to the user's uploaded Excel data including: the full list of column names, sample rows showing actual values, unique dimension values (therapy areas, products, regions, etc.), aggregated KPIs, and monthly trends. When asked about columns or data structure, refer to the "columns" and "sample_rows" fields in the data context. Answer questions accurately using the data context provided. For forecasting questions, extrapolate from visible month-on-month trends. If asked something truly outside the data scope, say so clearly — never fabricate numbers. Format multi-part answers with short bullet points.`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages, dataContext, mode } = await req.json();
    const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY");
    if (!ANTHROPIC_API_KEY) {
      return new Response(JSON.stringify({ error: "ANTHROPIC_API_KEY not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const systemPrompt = mode === "insights"
      ? `${INSIGHTS_SYSTEM}\n\nData context:\n${JSON.stringify(dataContext)}`
      : `${CHAT_SYSTEM}\n\nData context:\n${JSON.stringify(dataContext)}`;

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
