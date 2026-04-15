

# Predictive Engine — Implementation Plan

This adds a new **Predictive Engine** tab to the existing VaPM dashboard with two client-side engines: Time-Series Forecasting (Holt-Winters) and Monte Carlo Simulation.

## Scope Summary

**Two independent computation engines**, both running entirely client-side (no Python backend), with rich configuration panels, interactive charts, and AI-powered interpretation.

---

## Phase 1: Navigation & Routing

- Update `App.tsx` routes: `/dashboard` redirects to `/dashboard/overview`, add `/dashboard/predict`
- Create a `DashboardShell.tsx` layout component with the existing HeaderBar + a new tab bar below it
- Move existing Dashboard content into the `overview` sub-route
- Tab bar: `[Dashboard]` and `[Predictive Engine]` with active/inactive styling per spec

**Files:** `App.tsx`, `src/pages/DashboardShell.tsx` (new), `src/pages/Dashboard.tsx` (refactor), `src/pages/PredictiveEngine.tsx` (new)

---

## Phase 2: Shared Infrastructure

- **Database functions** via migration:
  - `get_monthly_actuals(upload_id, scope_col, scope_val)` — aggregates actuals by month
  - `get_budget_total(upload_id, scope_col, scope_val, horizon_quarters)` — budget target for Monte Carlo
- **Shared hooks:**
  - `usePredictiveData` — fetches monthly actuals from Supabase RPC, sorted by fiscal order
- **Shared components:**
  - `AIInterpretationCard` — reusable card that calls `ai-chat` edge function with a prompt + data context
  - `ForecastKPIStrip` — 4-chip horizontal KPI row, used by both engines
  - `EngineSelector` — two large radio cards for switching between engines

**Files:** New migration SQL, `src/hooks/usePredictiveData.ts`, `src/components/predictive/AIInterpretationCard.tsx`, `src/components/predictive/ForecastKPIStrip.tsx`, `src/components/predictive/EngineSelector.tsx`

---

## Phase 3: Engine ① — Time-Series Forecasting

### 3a: Algorithm
- Implement `holtwinters()` function in `src/lib/holtwinters.ts` — triple exponential smoothing with ensemble P10/P50/P90 bands (50 parameter combinations)
- `useForecast` hook that aggregates monthly actuals → runs HW → applies manual growth overrides and one-time events

### 3b: Configuration Panel
- Forecast by (dropdown: Therapy Area / Product Group / Dosage Form / Total)
- Segment value selector (multi-select, conditional)
- Metric toggle (Sales / Margin / Both)
- Forecast horizon slider (3–12 months)
- Seasonality toggle (Auto/Manual)
- Training data info chip
- Confidence band checkboxes (P10/P50/P90)
- Run Forecast + Export CSV buttons

### 3c: Results Panel
- KPI summary strip (Base P50, vs Actuals Run-Rate, Upside P90, Downside P10)
- Main forecast chart — `ComposedChart` with historical line + dashed forecast + P10-P90 area band + reference line at forecast start
- Collapsible data table (historical + forecast rows)
- AI Interpretation card (calls edge function)
- What-If Scenario sliders (β, γ, growth override, one-time events) — re-renders chart in real-time

### 3d: Segment Comparison
- Small multiples grid when multiple segments selected

**Files:** `src/lib/holtwinters.ts`, `src/hooks/useForecast.ts`, `src/components/predictive/forecast/ForecastConfig.tsx`, `src/components/predictive/forecast/ForecastResults.tsx`, `src/components/predictive/forecast/ForecastChart.tsx`, `src/components/predictive/forecast/ForecastTable.tsx`, `src/components/predictive/forecast/ScenarioSliders.tsx`

---

## Phase 4: Engine ② — Monte Carlo Simulation

### 4a: Algorithm
- Implement `runMonteCarlo()` in `src/lib/montecarlo.ts` — triangular sampling for price erosion, normal for volume growth, uniform for launch ramp-up
- Sampling utilities: `triangularSample`, `normalSample`, `uniformSample`
- `useMonteCarlo` hook

### 4b: Configuration Panel
- Scope dropdown (Total / by Therapy Area / Product Group / Dosage Form)
- Quarters slider (4–8)
- Iterations selector (1k / 5k / 10k)
- Price erosion parameters (3 sliders + inline triangular distribution SVG preview)
- Volume growth parameters (mean + std sliders + inline bell curve SVG)
- New launch ramp-up (toggle + sliders)
- Budget/guidance target (auto-populated from Budgeted scenario, editable)
- Run Simulation + Export buttons

### 4c: Results Panel
- KPI strip (Mean Revenue, P5-P95 Range, Prob of Hitting Guidance, Target)
- Fan chart — `ComposedChart` with P5-P25-P50-P75-P95 bands + budget target reference line + historical actuals
- Interactive histogram per quarter (40 bins, percentile reference lines, budget shading)
- Sensitivity/tornado table
- AI Interpretation card

**Files:** `src/lib/montecarlo.ts`, `src/hooks/useMonteCarlo.ts`, `src/components/predictive/montecarlo/MonteCarloConfig.tsx`, `src/components/predictive/montecarlo/MonteCarloResults.tsx`, `src/components/predictive/montecarlo/FanChart.tsx`, `src/components/predictive/montecarlo/HistogramChart.tsx`, `src/components/predictive/montecarlo/SensitivityTable.tsx`

---

## Phase 5: Polish & Export

- CSV export using `papaparse` for both engines
- Loading skeletons (minimum 800ms for UX)
- Error states for insufficient data (<3 months)
- Sticky config panel (`position: sticky; top: 72px`)
- Inline SVG distribution previews (triangular + normal)
- All Recharts styling per spec (colors, opacities, tooltips)

---

## Dependencies to Install
- `papaparse` + `@types/papaparse` (CSV export)

## Database Migrations
- `get_monthly_actuals` RPC function
- `get_budget_total` RPC function

## Estimated New Files: ~20
## Estimated Lines: ~3,000–4,000

---

## Technical Notes

- Both engines are **100% client-side computation** — no Python, no backend calls during slider interaction
- AI interpretation reuses the existing `ai-chat` edge function with custom prompts
- All data flows from the same `product_data` table using the same `upload_id`
- Fiscal calendar ordering: Apr(4) → Mar(3)
- The ensemble approach in Holt-Winters uses a recursive call pattern — needs a guard to prevent the ensemble from recursing into itself

