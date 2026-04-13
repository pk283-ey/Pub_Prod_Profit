

# VaPM Product Profitability Dashboard — Build Plan

## Summary
Build a complete pharma product profitability dashboard with Excel upload, interactive charts, global filters, KPI cards, and an AI chat panel powered by Claude — all in one implementation pass.

## Key Adaptations from Your Spec

| Spec says | What we'll do | Why |
|-----------|--------------|-----|
| Python pandas Edge Function for parsing | **SheetJS (xlsx) client-side** | Supabase Edge Functions run Deno, not Python — you approved this |
| Anthropic Claude direct | **Edge Function `ai-chat`** calling Anthropic API with your key stored as a Lovable secret | Keeps key server-side |
| `react-gauge-chart` | **Custom SVG gauge component** | Better control over styling to match the spec exactly |
| Supabase RPC functions for aggregation | **Client-side aggregation** initially; RPC functions can be added later for performance | Faster to ship; 28K rows aggregate fine in JS |

## Pre-requisites (Your Action Needed)

1. **Anthropic API Key** — I'll prompt Lovable's secret management tool to request your `ANTHROPIC_API_KEY`. You'll paste it in when asked.
2. **No sample data needed** — the app is fully data-driven from your Excel upload.

## What Gets Built

### 1. Database Setup (Lovable Cloud / Supabase)
- Migration: `product_data` table with all 38+ columns, indexes
- Migration: `upload_sessions` table for session history
- RLS policies for open access (no auth required)

### 2. Design System & Global Setup
- Tailwind config: custom colors (`primary-blue: #0F6FBF`, `emerald: #10B981`, etc.)
- Google Fonts: IBM Plex Mono + Inter
- Global colour map utility (`dimensionColourMap`)
- Number formatting utilities (`formatMoney`, `formatPct`, `formatAxis`)
- Fiscal month ordering utility
- Error boundary wrapper component

### 3. Upload Landing Page (`/`)
- Drag-and-drop zone with validation (.xlsx, 10MB limit, mandatory column check)
- Storage option: "Process in session only" vs "Save to Supabase"
- Progress stepper (validate → parse → load → redirect)
- Client-side Excel parsing with SheetJS + column mapping
- Batch insert (500-row chunks) with progress bar
- Previous sessions panel (last 5 uploads from `upload_sessions`)

### 4. Dashboard Page (`/dashboard`)
- **Header bar**: logo, filename chip, "Replace Data" + "Ask AI" buttons
- **Global filter bar** (sticky): SBU, Fiscal Year, Scenario, Fiscal Quarter, Therapy Area — all reactive with 300ms debounce
- **KPI cards row** (6 cards): Net Sales, Margin, Margin %, Top Therapy Area, Top Product Group, Top Brand
- **Monthwise Performance Trend** (60% width): ComposedChart with 4 tab modes, dual Y-axes, current month reference line
- **Actuals vs Budget Gauge** (40% width): Custom SVG semicircle gauge with Sales/Margin toggle
- **Top/Bottom N Chart** (full width): Bar + line ComposedChart with dimension selector, N slider, top/bottom toggle
- **Therapy Area Scatter** (55% width): ScatterChart with bubble sizing, median reference lines
- **Sales Contribution Donut** (45% width): PieChart donut with dimension dropdown, "Others" grouping
- Loading skeletons for every chart
- Empty state illustrations per chart

### 5. AI Chat Panel
- Slide-in 400px right overlay with backdrop
- Edge Function `ai-chat` calling Anthropic Claude (`claude-sonnet-4-20250514`)
- Auto-insights on first open (4 insight cards)
- Free-form Q&A with full conversation history
- Data context JSON computed from current filtered data
- Typing indicator (animated dots)

### 6. Edge Functions
- `ai-chat/index.ts` — proxies requests to Anthropic API, injects system prompt + data context

## Technical Details

### File Structure (new files)
```text
src/
  pages/
    Index.tsx              — Upload landing
    Dashboard.tsx          — Main dashboard
  components/
    upload/
      DropZone.tsx
      StorageOption.tsx
      ProgressStepper.tsx
      PreviousSessions.tsx
    dashboard/
      HeaderBar.tsx
      GlobalFilterBar.tsx
      KPICards.tsx
      MonthwiseTrend.tsx
      BudgetGauge.tsx
      TopBottomNChart.tsx
      TherapyAreaScatter.tsx
      SalesDonut.tsx
      AIChatPanel.tsx
    common/
      ErrorBoundary.tsx
      ChartSkeleton.tsx
      EmptyState.tsx
  hooks/
    useProductData.ts      — data state + filtering
    useFilteredData.ts     — memoized aggregations
  lib/
    excelParser.ts         — SheetJS parsing + column mapping
    colorMap.ts            — dimensionColourMap
    formatters.ts          — money, pct, axis formatting
    fiscalMonth.ts         — month ordering
    supabaseClient.ts      — Supabase client
supabase/
  functions/
    ai-chat/index.ts
  migrations/
    001_create_tables.sql
```

### Dependencies to Install
- `recharts` — all charts
- `xlsx` (SheetJS) — Excel parsing
- `lucide-react` — icons (already likely available)
- `@supabase/supabase-js` — database client

