
CREATE OR REPLACE FUNCTION public.execute_readonly_query(query_text text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  normalized text;
  result jsonb;
BEGIN
  -- Normalize: trim and lowercase for validation
  normalized := lower(trim(query_text));

  -- Must start with SELECT
  IF NOT (normalized LIKE 'select %' OR normalized LIKE 'select\n%') THEN
    RAISE EXCEPTION 'Only SELECT queries are allowed';
  END IF;

  -- Block dangerous keywords
  IF normalized ~ '\b(insert|update|delete|drop|alter|truncate|create|grant|revoke|execute|copy|pg_)\b' THEN
    RAISE EXCEPTION 'Query contains forbidden keywords';
  END IF;

  -- Must reference product_data
  IF NOT normalized ~ '\bproduct_data\b' THEN
    RAISE EXCEPTION 'Query must reference the product_data table';
  END IF;

  -- Block references to other known tables or schemas
  IF normalized ~ '\b(upload_sessions|auth\.|storage\.|pg_catalog)\b' THEN
    RAISE EXCEPTION 'Query references forbidden tables or schemas';
  END IF;

  -- Enforce row limit: inject LIMIT 200 if no LIMIT present
  IF NOT normalized ~ '\blimit\b' THEN
    query_text := query_text || ' LIMIT 200';
  END IF;

  -- Execute and return as JSON
  EXECUTE 'SELECT jsonb_agg(row_to_json(t)) FROM (' || query_text || ') t'
  INTO result;

  RETURN COALESCE(result, '[]'::jsonb);
END;
$$;
