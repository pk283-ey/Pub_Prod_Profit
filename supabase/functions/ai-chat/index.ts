import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import {
  buildColumnsCatalogAnswer,
  buildColumnsUsedAnswer,
  buildDeterministicInsights,
  buildPlannerContext,
  buildPlannerSystemPrompt,
  executeQueryPlan,
  formatExecutionResult,
  isColumnReferenceQuestion,
  isListColumnsQuestion,
  type ChatMessage,
  type DataRow,
  type PlannerContext,
  type QueryPlan,
  PLANNABLE_FILTER_COLUMNS,
  PLANNABLE_GROUP_COLUMNS,
  PLANNABLE_METRICS,
} from "./analytics.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const AI_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const AI_MODEL = "google/gemini-3-flash-preview";
const CACHE_TTL = 5 * 60 * 1000;

const datasetCache = new Map<string, { rows: DataRow[]; plannerContext: PlannerContext; timestamp: number }>();

async function fetchAllData(uploadId: string): Promise<DataRow[]> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const sb = createClient(supabaseUrl, supabaseKey);

  const allRows: DataRow[] = [];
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

async function getDataset(uploadId: string) {
  const cached = datasetCache.get(uploadId);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    console.log(`Using cached dataset for ${uploadId}`);
    return cached;
  }

  const rows = await fetchAllData(uploadId);
  console.log(`Fetched ${rows.length} rows for upload ${uploadId}`);
  const plannerContext = buildPlannerContext(rows);
  const dataset = { rows, plannerContext, timestamp: Date.now() };
  datasetCache.set(uploadId, dataset);
  return dataset;
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function buildPlanTool() {
  return [{
    type: "function",
    function: {
      name: "plan_dataset_query",
      description: "Plan the exact dataset calculation needed to answer the user's question.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          action: { type: "string", enum: ["aggregate", "rank", "list_columns", "clarify", "unsupported"] },
          metric: { type: "string", enum: [...PLANNABLE_METRICS] },
          group_by: { type: "array", items: { type: "string", enum: [...PLANNABLE_GROUP_COLUMNS] } },
          filters: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                column: { type: "string", enum: [...PLANNABLE_FILTER_COLUMNS] },
                values: { type: "array", items: { type: "string" } },
              },
              required: ["column", "values"],
            },
          },
          sort_direction: { type: "string", enum: ["asc", "desc"] },
          limit: { type: "integer", minimum: 1, maximum: 50 },
          clarification: { type: "string" },
        },
        required: ["action"],
      },
    },
  }];
}

function sanitizePlan(rawPlan: Record<string, unknown>): QueryPlan {
  const allowedActions = new Set(["aggregate", "rank", "list_columns", "clarify", "unsupported"]);
  const allowedMetrics = new Set<string>(PLANNABLE_METRICS);
  const allowedGroupColumns = new Set<string>(PLANNABLE_GROUP_COLUMNS);
  const allowedFilterColumns = new Set<string>(PLANNABLE_FILTER_COLUMNS);

  const action = typeof rawPlan.action === "string" && allowedActions.has(rawPlan.action)
    ? rawPlan.action
    : "unsupported";
  const metric = typeof rawPlan.metric === "string" && allowedMetrics.has(rawPlan.metric)
    ? rawPlan.metric as QueryPlan["metric"]
    : undefined;
  const group_by = Array.isArray(rawPlan.group_by)
    ? rawPlan.group_by.filter((column): column is string => typeof column === "string" && allowedGroupColumns.has(column))
    : undefined;
  const filters = Array.isArray(rawPlan.filters)
    ? rawPlan.filters
        .filter((filter): filter is { column: string; values: string[] } => {
          if (!filter || typeof filter !== "object") return false;
          const column = (filter as { column?: unknown }).column;
          const values = (filter as { values?: unknown }).values;
          return typeof column === "string"
            && allowedFilterColumns.has(column)
            && Array.isArray(values)
            && values.every((value) => typeof value === "string" && value.trim().length > 0);
        })
        .map((filter) => ({ column: filter.column, values: filter.values.map((value) => value.trim()) }))
    : undefined;
  const sort_direction = rawPlan.sort_direction === "asc" || rawPlan.sort_direction === "desc"
    ? rawPlan.sort_direction
    : undefined;
  const limit = typeof rawPlan.limit === "number" && Number.isFinite(rawPlan.limit)
    ? Math.max(1, Math.min(50, Math.round(rawPlan.limit)))
    : undefined;
  const clarification = typeof rawPlan.clarification === "string"
    ? rawPlan.clarification.trim()
    : undefined;

  if ((action === "aggregate" || action === "rank") && !metric) {
    return { action: "clarify", clarification: "- Please specify whether you want sales, margin, COGM, sales volume, or margin %." };
  }

  return { action, metric, group_by, filters, sort_direction, limit, clarification };
}

async function planQuestion(question: string, plannerContext: PlannerContext, apiKey: string): Promise<QueryPlan> {
  const response = await fetch(AI_GATEWAY_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: AI_MODEL,
      temperature: 0,
      stream: false,
      messages: [
        { role: "system", content: buildPlannerSystemPrompt(plannerContext) },
        { role: "user", content: question },
      ],
      tools: buildPlanTool(),
      tool_choice: { type: "function", function: { name: "plan_dataset_query" } },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("AI planner error:", response.status, errorText);
    if (response.status === 429) throw new Error("RATE_LIMIT");
    if (response.status === 402) throw new Error("CREDITS_EXHAUSTED");
    throw new Error(`AI planner error: ${response.status}`);
  }

  const result = await response.json();
  const rawArguments = result.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;

  if (!rawArguments) {
    console.warn("Planner returned no tool call", result);
    return { action: "unsupported" };
  }

  try {
    return sanitizePlan(JSON.parse(rawArguments));
  } catch (error) {
    console.error("Failed to parse planner arguments", rawArguments, error);
    return { action: "unsupported" };
  }
}

function getLatestUserQuestion(messages: ChatMessage[]) {
  return [...messages].reverse().find((message) => message.role !== "assistant")?.content?.trim() || "";
}

function getPreviousUserQuestion(messages: ChatMessage[]) {
  const userMessages = messages.filter((message) => message.role !== "assistant");
  return userMessages.length > 1 ? userMessages[userMessages.length - 2].content.trim() : "";
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages = [], mode, uploadId } = await req.json();
    if (!uploadId) {
      return jsonResponse({ error: "Upload session is required for exact dataset answers.", retryable: false });
    }

    const { rows, plannerContext } = await getDataset(uploadId);
    if (!rows.length) {
      return jsonResponse({ error: "No uploaded rows were found for this session.", retryable: false });
    }

    if (mode === "insights") {
      return jsonResponse({ response: JSON.stringify(buildDeterministicInsights(rows)) });
    }

    const latestQuestion = getLatestUserQuestion(messages as ChatMessage[]);
    if (!latestQuestion) {
      return jsonResponse({ error: "Please ask a question.", retryable: false });
    }

    if (isListColumnsQuestion(latestQuestion)) {
      return jsonResponse({ response: buildColumnsCatalogAnswer() });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return jsonResponse({ error: "LOVABLE_API_KEY not configured", retryable: false }, 500);
    }

    if (isColumnReferenceQuestion(latestQuestion)) {
      const previousQuestion = getPreviousUserQuestion(messages as ChatMessage[]);
      if (!previousQuestion) {
        return jsonResponse({ response: "- Ask an exact dataset question first, then I can list the columns I used." });
      }

      const previousPlan = await planQuestion(previousQuestion, plannerContext, LOVABLE_API_KEY);
      return jsonResponse({ response: buildColumnsUsedAnswer(previousPlan, plannerContext) });
    }

    const plan = await planQuestion(latestQuestion, plannerContext, LOVABLE_API_KEY);
    const execution = executeQueryPlan(rows, plannerContext, plan);
    return jsonResponse({ response: formatExecutionResult(plan, execution) });
  } catch (e) {
    if (e instanceof Error && e.message === "RATE_LIMIT") {
      return jsonResponse({
        error: "The AI service is temporarily busy. Please wait a moment and try again.",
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
