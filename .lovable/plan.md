

## Problem Diagnosis

The current architecture uses an LLM to generate a structured "query plan" (filter columns, group-by, metric), then executes that plan in JavaScript. The LLM can misinterpret the user's question — picking wrong filters, wrong metrics, or wrong groupings — leading to incorrect numbers that look like hallucination.

## Recommended Approach: Text-to-SQL

The most reliable way to get **zero hallucination on structured tabular data** is **Text-to-SQL**:

1. The LLM generates a **read-only SQL query** (SELECT only) against the `product_data` table
2. The system **validates and sanitizes** the SQL (no mutations, no joins to other tables)
3. The query runs **directly against the database** via the service role client
4. The raw result rows are returned as a formatted markdown table

This eliminates the middle "planner" layer entirely. SQL is deterministic — if the query is correct, the numbers are correct. And LLMs are significantly better at generating SQL than custom structured plans because SQL is heavily represented in training data.

## Architecture

```text
User question
    │
    ▼
┌─────────────────────────┐
│  LLM (Gemini)           │
│  System prompt:          │
│  - Table schema          │
│  - Sample values         │
│  - "Output ONLY a       │
│    SELECT query"         │
└────────┬────────────────┘
         │  SQL string
         ▼
┌─────────────────────────┐
│  SQL Validator           │
│  - Must start with      │
│    SELECT                │
│  - No INSERT/UPDATE/     │
│    DELETE/DROP/ALTER     │
│  - Only product_data    │
│    table allowed         │
│  - LIMIT ≤ 200          │
└────────┬────────────────┘
         │  validated SQL
         ▼
┌─────────────────────────┐
│  Supabase .rpc() or     │
│  service-role pg query   │
│  via supabase-js         │
└────────┬────────────────┘
         │  result rows
         ▼
┌─────────────────────────┐
│  LLM (Gemini)           │
│  "Format these results   │
│   as a concise answer    │
│   with markdown table"   │
└─────────────────────────┘
```

## Implementation Steps

### 1. Create a database function for safe SQL execution
A `SECURITY DEFINER` function in the public schema that:
- Accepts a SQL string parameter
- Validates it's a SELECT-only query against `product_data`
- Executes it and returns JSON rows
- Has a row limit (200) to prevent massive responses

### 2. Rewrite `supabase/functions/ai-chat/index.ts`
- **Stage 1 — SQL generation**: Send the user's question + full table schema + sample distinct values (therapy areas, SKU descriptions, etc.) to Gemini with instructions to output ONLY a SQL query
- **Stage 2 — Execute**: Call the database function with the generated SQL
- **Stage 3 — Format**: Send the raw results back to Gemini with instructions to format as concise bullet points + markdown tables
- Keep the upload_id filter always injected (WHERE upload_id = '...') so queries are scoped

### 3. Remove `analytics.ts`
The planner-executor engine becomes unnecessary.

### 4. Keep deterministic insights
The auto-insights on dashboard load can still use a fixed SQL query (no LLM needed).

### 5. Update `AIChatPanel.tsx`
Minor updates to handle the new response format (already supports markdown tables).

## Safety Guardrails
- SQL validated via regex + parsing before execution
- Only SELECT allowed; only `product_data` table
- upload_id always injected server-side (user can't query other sessions' data)
- Row limit enforced (LIMIT 200)
- The database function uses a read-only approach

## Why This Is Better
- **No hallucination on numbers**: SQL returns exact database values
- **Better LLM accuracy**: LLMs generate SQL far more reliably than custom structured plans
- **Simpler code**: Removes ~700 lines of analytics.ts planner/executor logic
- **More flexible**: Any question that can be expressed as SQL works automatically (percentages, comparisons, date ranges, etc.)

