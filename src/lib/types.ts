export interface ProductRow {
  upload_id: string;
  source_name?: string | null;
  data_source?: string | null;
  reported_sbu?: string | null;
  sbu?: string | null;
  region?: string | null;
  country?: string | null;
  sales_entity?: string | null;
  currency?: string | null;
  sku_code?: string | null;
  sku_desc?: string | null;
  local_code_ndc?: string | null;
  division?: string | null;
  product_group?: string | null;
  brand_group?: string | null;
  therapy_area?: string | null;
  manufacturing_source?: string | null;
  strength_mg?: string | null;
  api_name?: string | null;
  dosage_form?: string | null;
  tag_category?: string | null;
  platform?: string | null;
  packsize?: string | null;
  packtype?: string | null;
  npl_inline?: string | null;
  launch_year_date?: string | null;
  acute_chronic?: string | null;
  copa_division?: string | null;
  segment?: string | null;
  sales_channel?: string | null;
  scenario?: string | null;
  month_text?: string | null;
  month_name?: string | null;
  month_num?: number | null;
  year?: number | null;
  fiscal_year?: number | null;
  fiscal_quarter?: string | null;
  sales_volume?: number | null;
  sales?: number | null;
  cogm?: number | null;
  margin?: number | null;
}

export interface Filters {
  sbu: string[];
  fiscalYear: number | null;
  scenarios: string[];
  fiscalQuarters: string[];
  therapyAreas: string[];
}

export const DEFAULT_FILTERS: Filters = {
  sbu: [],
  fiscalYear: null,
  scenarios: ['Actuals'],
  fiscalQuarters: ['FQ1', 'FQ2', 'FQ3', 'FQ4'],
  therapyAreas: [],
};
