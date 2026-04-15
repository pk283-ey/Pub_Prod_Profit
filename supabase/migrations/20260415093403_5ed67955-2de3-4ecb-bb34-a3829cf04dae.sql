
-- RPC: get_monthly_actuals
-- Returns monthly aggregated actuals for a given upload_id, optionally scoped by a column
CREATE OR REPLACE FUNCTION public.get_monthly_actuals(
  p_upload_id uuid,
  p_scope_col text DEFAULT NULL,
  p_scope_val text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  result jsonb;
  query_text text;
BEGIN
  query_text := 'SELECT fiscal_year, month_name, month_num, 
    SUM(sales) as total_sales, SUM(margin) as total_margin, SUM(cogm) as total_cogm, SUM(sales_volume) as total_volume
    FROM product_data 
    WHERE upload_id = $1 AND scenario = ''Actuals''';

  IF p_scope_col IS NOT NULL AND p_scope_val IS NOT NULL THEN
    IF p_scope_col NOT IN ('therapy_area', 'product_group', 'dosage_form', 'brand_group', 'sbu') THEN
      RAISE EXCEPTION 'Invalid scope column';
    END IF;
    query_text := query_text || ' AND ' || quote_ident(p_scope_col) || ' = $2';
  END IF;

  query_text := query_text || ' GROUP BY fiscal_year, month_name, month_num ORDER BY fiscal_year, month_num';

  IF p_scope_col IS NOT NULL AND p_scope_val IS NOT NULL THEN
    EXECUTE query_text INTO result USING p_upload_id, p_scope_val;
  ELSE
    EXECUTE query_text INTO result USING p_upload_id;
  END IF;

  -- jsonb_agg version
  IF p_scope_col IS NOT NULL AND p_scope_val IS NOT NULL THEN
    EXECUTE 'SELECT jsonb_agg(row_to_json(t)) FROM (' || 
      replace(replace(query_text, '$1', quote_literal(p_upload_id::text)), '$2', quote_literal(p_scope_val)) 
      || ') t' INTO result;
  ELSE
    EXECUTE 'SELECT jsonb_agg(row_to_json(t)) FROM (' || 
      replace(query_text, '$1', quote_literal(p_upload_id::text)) 
      || ') t' INTO result;
  END IF;

  RETURN COALESCE(result, '[]'::jsonb);
END;
$$;

-- RPC: get_budget_total
-- Returns total budgeted sales for given upload_id, scoped optionally, over a number of quarters
CREATE OR REPLACE FUNCTION public.get_budget_total(
  p_upload_id uuid,
  p_scope_col text DEFAULT NULL,
  p_scope_val text DEFAULT NULL,
  p_horizon_quarters integer DEFAULT 4
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  result jsonb;
  allowed_quarters text[];
  query_text text;
BEGIN
  -- Build allowed quarters array based on horizon
  allowed_quarters := ARRAY[]::text[];
  IF p_horizon_quarters >= 1 THEN allowed_quarters := allowed_quarters || 'FQ1'; END IF;
  IF p_horizon_quarters >= 2 THEN allowed_quarters := allowed_quarters || 'FQ2'; END IF;
  IF p_horizon_quarters >= 3 THEN allowed_quarters := allowed_quarters || 'FQ3'; END IF;
  IF p_horizon_quarters >= 4 THEN allowed_quarters := allowed_quarters || 'FQ4'; END IF;
  IF p_horizon_quarters >= 5 THEN allowed_quarters := allowed_quarters || 'FQ5'; END IF;
  IF p_horizon_quarters >= 6 THEN allowed_quarters := allowed_quarters || 'FQ6'; END IF;
  IF p_horizon_quarters >= 7 THEN allowed_quarters := allowed_quarters || 'FQ7'; END IF;
  IF p_horizon_quarters >= 8 THEN allowed_quarters := allowed_quarters || 'FQ8'; END IF;

  query_text := 'SELECT SUM(sales) as budget_total, SUM(margin) as budget_margin, COUNT(*) as row_count
    FROM product_data 
    WHERE upload_id = ' || quote_literal(p_upload_id::text) || 
    ' AND scenario = ''Budgeted'' AND fiscal_quarter = ANY(' || quote_literal(allowed_quarters::text) || '::text[])';

  IF p_scope_col IS NOT NULL AND p_scope_val IS NOT NULL THEN
    IF p_scope_col NOT IN ('therapy_area', 'product_group', 'dosage_form', 'brand_group', 'sbu') THEN
      RAISE EXCEPTION 'Invalid scope column';
    END IF;
    query_text := query_text || ' AND ' || quote_ident(p_scope_col) || ' = ' || quote_literal(p_scope_val);
  END IF;

  EXECUTE 'SELECT row_to_json(t)::jsonb FROM (' || query_text || ') t' INTO result;

  RETURN COALESCE(result, '{"budget_total": 0, "budget_margin": 0, "row_count": 0}'::jsonb);
END;
$$;
