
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
  normalized := lower(trim(query_text));

  IF NOT (normalized LIKE 'select %' OR normalized LIKE 'select' || chr(10) || '%') THEN
    RAISE EXCEPTION 'Only SELECT queries are allowed';
  END IF;

  IF normalized ~* '(^|[^a-z_])(insert|update|delete|drop|alter|truncate|create|grant|revoke|execute|copy)([^a-z_]|$)' THEN
    RAISE EXCEPTION 'Query contains forbidden keywords';
  END IF;

  IF position('product_data' in normalized) = 0 THEN
    RAISE EXCEPTION 'Query must reference the product_data table';
  END IF;

  IF normalized ~* '(^|[^a-z_])(upload_sessions|information_schema)([^a-z_]|$)' OR normalized LIKE '%auth.%' OR normalized LIKE '%storage.%' OR normalized LIKE '%pg_catalog.%' THEN
    RAISE EXCEPTION 'Query references forbidden tables or schemas';
  END IF;

  IF position('limit' in normalized) = 0 THEN
    query_text := query_text || ' LIMIT 200';
  END IF;

  EXECUTE 'SELECT jsonb_agg(row_to_json(t)) FROM (' || query_text || ') t'
  INTO result;

  RETURN COALESCE(result, '[]'::jsonb);
END;
$$;
