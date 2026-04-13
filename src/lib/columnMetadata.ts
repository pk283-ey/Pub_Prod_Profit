/**
 * Column Metadata Configuration
 * 
 * This file maps database columns to their descriptions, helping the AI
 * understand the data and answer questions accurately.
 * 
 * HOW TO EDIT:
 * - Each entry has: column (DB column name), excelHeader (original Excel name),
 *   description (what it means), and sampleValues (examples).
 * - Add "notes" to any column for special instructions the AI should follow.
 * - The AI receives this metadata with every query.
 */

export interface ColumnMeta {
  column: string;
  excelHeader: string;
  description: string;
  dataType: 'text' | 'number';
  sampleValues?: string[];
  notes?: string;
}

export const COLUMN_METADATA: ColumnMeta[] = [
  // === Organizational Hierarchy ===
  { column: 'source_name', excelHeader: 'Source.Name', description: 'Source file or system name', dataType: 'text' },
  { column: 'data_source', excelHeader: 'Data Source', description: 'Origin system of the data', dataType: 'text' },
  { column: 'reported_sbu', excelHeader: 'Reported SBU', description: 'Strategic Business Unit as reported', dataType: 'text' },
  { column: 'sbu', excelHeader: 'SBU', description: 'Strategic Business Unit (primary business segment)', dataType: 'text', notes: 'Primary organizational grouping. Common values: US SBU, EU SBU, etc.' },
  { column: 'region', excelHeader: 'Region', description: 'Geographic region', dataType: 'text' },
  { column: 'country', excelHeader: 'Country', description: 'Country of sale', dataType: 'text' },
  { column: 'sales_entity', excelHeader: 'Sales Entity', description: 'Legal sales entity', dataType: 'text' },
  { column: 'currency', excelHeader: 'Currency', description: 'Currency code (e.g. USD)', dataType: 'text' },

  // === Product Hierarchy ===
  { column: 'sku_code', excelHeader: 'SKU code', description: 'Stock Keeping Unit code — unique product identifier', dataType: 'text' },
  { column: 'sku_desc', excelHeader: 'SKU Desc', description: 'SKU description — full product name with strength and pack details', dataType: 'text', notes: 'This is the most granular product identifier. Use this when user asks about specific products or SKUs.' },
  { column: 'local_code_ndc', excelHeader: 'Local code/NDC Code', description: 'National Drug Code or local product code', dataType: 'text' },
  { column: 'division', excelHeader: 'Division', description: 'Business division', dataType: 'text' },
  { column: 'product_group', excelHeader: 'Product Group', description: 'Product family grouping', dataType: 'text', notes: 'Groups multiple SKUs under one product family.' },
  { column: 'brand_group', excelHeader: 'Brand Group', description: 'Brand family grouping', dataType: 'text' },
  { column: 'therapy_area', excelHeader: 'Therapy Area', description: 'Therapeutic category (e.g. Inhalation, Oncology, CNS)', dataType: 'text', notes: 'Key dimension for analysis. Users frequently ask about top products within a therapy area.' },
  { column: 'manufacturing_source', excelHeader: 'Manufacturing Source', description: 'Manufacturing plant or source', dataType: 'text' },
  { column: 'strength_mg', excelHeader: 'Strength (mg)', description: 'Drug strength in milligrams', dataType: 'text' },
  { column: 'api_name', excelHeader: 'API Name', description: 'Active Pharmaceutical Ingredient name', dataType: 'text' },
  { column: 'dosage_form', excelHeader: 'Dosage Form', description: 'Drug form (e.g. Tablet, Capsule, Injection)', dataType: 'text' },

  // === Product Classification ===
  { column: 'tag_category', excelHeader: 'Tag/Category', description: 'Product tag or category classification', dataType: 'text' },
  { column: 'platform', excelHeader: 'Platform', description: 'Technology platform', dataType: 'text' },
  { column: 'packsize', excelHeader: 'Packsize', description: 'Number of units per pack', dataType: 'text' },
  { column: 'packtype', excelHeader: 'Packtype', description: 'Packaging type', dataType: 'text' },
  { column: 'npl_inline', excelHeader: 'NPL/Inline', description: 'New Product Launch vs Inline product', dataType: 'text' },
  { column: 'launch_year_date', excelHeader: 'Launch year and date', description: 'Product launch year/date', dataType: 'text' },
  { column: 'acute_chronic', excelHeader: 'Acute/Chronic', description: 'Whether the condition is acute or chronic', dataType: 'text' },
  { column: 'copa_division', excelHeader: 'Copa division', description: 'COPA (Cost of Profitability Analysis) division', dataType: 'text' },
  { column: 'segment', excelHeader: 'Segment', description: 'Market segment', dataType: 'text' },
  { column: 'sales_channel', excelHeader: 'Sales Channel', description: 'Distribution channel (e.g. Direct, Wholesale)', dataType: 'text' },

  // === Time Dimensions ===
  { column: 'scenario', excelHeader: 'Scenario', description: 'Data scenario type', dataType: 'text', notes: 'Key filter. Common values: "Actuals", "Budgeted". When user asks about performance, default to Actuals unless specified.' },
  { column: 'month_text', excelHeader: 'MonthText', description: 'Month as text (e.g. Jan-24)', dataType: 'text' },
  { column: 'month_name', excelHeader: 'MonthName', description: 'Month name (e.g. January)', dataType: 'text' },
  { column: 'month_num', excelHeader: 'MonthNum', description: 'Month number (1-12)', dataType: 'number' },
  { column: 'year', excelHeader: 'Year', description: 'Calendar year', dataType: 'number' },
  { column: 'fiscal_year', excelHeader: 'FiscalYear', description: 'Fiscal year', dataType: 'number' },
  { column: 'fiscal_quarter', excelHeader: 'FiscalQuarter', description: 'Fiscal quarter (FQ1, FQ2, FQ3, FQ4)', dataType: 'text' },

  // === Metrics (Numeric) ===
  { column: 'sales_volume', excelHeader: 'Sales Volume', description: 'Number of units sold', dataType: 'number' },
  { column: 'sales', excelHeader: 'Sales', description: 'Net sales revenue in local currency', dataType: 'number', notes: 'Primary revenue metric. When user asks about "revenue" or "sales", use this column.' },
  { column: 'cogm', excelHeader: 'COGM', description: 'Cost of Goods Manufactured', dataType: 'number', notes: 'Manufacturing cost. Margin = Sales - COGM (approximately).' },
  { column: 'margin', excelHeader: 'Margin', description: 'Gross margin (Sales minus COGM)', dataType: 'number', notes: 'Profitability metric. Margin % = (Margin / Sales) * 100.' },
];

/**
 * General business context the AI should know.
 * Edit this to add domain-specific instructions.
 */
export const BUSINESS_CONTEXT = `
This is a pharmaceutical company's sales and financial dataset.
- Each row represents a product-month-scenario combination.
- "Actuals" = real sales data; "Budgeted" = planned/forecasted numbers.
- To compare Actuals vs Budget, filter by scenario and compare the same product/period.
- Margin % is calculated as (margin / sales) * 100.
- SBU = Strategic Business Unit, the primary organizational segment.
- When aggregating, always SUM the numeric columns (sales, margin, cogm, sales_volume).
- SKU Desc is the most granular product level; Product Group and Brand Group are higher-level groupings.
- Therapy Area is a key analytical dimension (e.g., Inhalation, Oncology, CNS, etc.).
`;
