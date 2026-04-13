
CREATE TABLE public.product_data (
  id BIGSERIAL PRIMARY KEY,
  upload_id UUID NOT NULL,
  uploaded_at TIMESTAMPTZ DEFAULT NOW(),
  source_name TEXT,
  data_source TEXT,
  reported_sbu TEXT,
  sbu TEXT,
  region TEXT,
  country TEXT,
  sales_entity TEXT,
  currency TEXT,
  sku_code TEXT,
  sku_desc TEXT,
  local_code_ndc TEXT,
  division TEXT,
  product_group TEXT,
  brand_group TEXT,
  therapy_area TEXT,
  manufacturing_source TEXT,
  strength_mg TEXT,
  api_name TEXT,
  dosage_form TEXT,
  tag_category TEXT,
  platform TEXT,
  packsize TEXT,
  packtype TEXT,
  npl_inline TEXT,
  launch_year_date TEXT,
  acute_chronic TEXT,
  copa_division TEXT,
  segment TEXT,
  sales_channel TEXT,
  scenario TEXT,
  month_text TEXT,
  month_name TEXT,
  month_num INTEGER,
  year INTEGER,
  fiscal_year INTEGER,
  fiscal_quarter TEXT,
  sales_volume NUMERIC,
  sales NUMERIC,
  cogm NUMERIC,
  margin NUMERIC
);

CREATE INDEX idx_product_data_upload ON public.product_data(upload_id);
CREATE INDEX idx_product_data_filters ON public.product_data(sbu, fiscal_year, scenario, fiscal_quarter);
CREATE INDEX idx_product_data_scenario ON public.product_data(scenario);
CREATE INDEX idx_product_data_therapy ON public.product_data(therapy_area);

ALTER TABLE public.product_data ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all select on product_data" ON public.product_data FOR SELECT USING (true);
CREATE POLICY "Allow all insert on product_data" ON public.product_data FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow all delete on product_data" ON public.product_data FOR DELETE USING (true);

CREATE TABLE public.upload_sessions (
  upload_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name TEXT,
  row_count INTEGER,
  uploaded_at TIMESTAMPTZ DEFAULT NOW(),
  description TEXT
);

ALTER TABLE public.upload_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all select on upload_sessions" ON public.upload_sessions FOR SELECT USING (true);
CREATE POLICY "Allow all insert on upload_sessions" ON public.upload_sessions FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow all delete on upload_sessions" ON public.upload_sessions FOR DELETE USING (true);
