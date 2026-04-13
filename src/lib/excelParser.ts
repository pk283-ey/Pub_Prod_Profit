import * as XLSX from 'xlsx';

const COLUMN_MAP: Record<string, string> = {
  'Source.Name': 'source_name',
  'Data Source': 'data_source',
  'Reported SBU': 'reported_sbu',
  'SBU': 'sbu',
  'Region': 'region',
  'Country': 'country',
  'Sales Entity': 'sales_entity',
  'Currency': 'currency',
  'SKU code': 'sku_code',
  'SKU Desc': 'sku_desc',
  'Local code/NDC Code': 'local_code_ndc',
  'Divison': 'division',
  'Division': 'division',
  'Product Group': 'product_group',
  'Brand Group': 'brand_group',
  'Therapy Area': 'therapy_area',
  'Manufacturing Source': 'manufacturing_source',
  'Strength (mg)': 'strength_mg',
  'API Name': 'api_name',
  'Dosage Form': 'dosage_form',
  'Tag/Category': 'tag_category',
  'Platform': 'platform',
  'Packsize': 'packsize',
  'Packtype': 'packtype',
  'NPL/Inline': 'npl_inline',
  'Launch year and date': 'launch_year_date',
  'Acute/Chonic': 'acute_chronic',
  'Acute/Chronic': 'acute_chronic',
  'Copa division': 'copa_division',
  'Segment': 'segment',
  'Sales Channel': 'sales_channel',
  'Scenario': 'scenario',
  'MonthText': 'month_text',
  'MonthName': 'month_name',
  'MonthNum': 'month_num',
  'Year': 'year',
  'FiscalYear': 'fiscal_year',
  'FiscalQuarter': 'fiscal_quarter',
  'Sales Volume': 'sales_volume',
  'Sales': 'sales',
  'COGM': 'cogm',
  'Margin': 'margin',
};

const MANDATORY_COLUMNS = ['sales', 'margin', 'scenario', 'fiscal_year', 'month_name', 'sbu'];
const NUMERIC_COLS = ['sales_volume', 'sales', 'cogm', 'margin', 'month_num', 'year', 'fiscal_year'];

export interface ParseResult {
  uploadId: string;
  rowCount: number;
  records: Record<string, unknown>[];
  errors: string[];
}

export const parseExcelFile = (file: File): Promise<ParseResult> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target!.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rawRows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(sheet);

        // Build case-insensitive lookup (trimmed, collapsed whitespace)
        const normalise = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
        const ciMap = new Map<string, string>();
        for (const [excelCol, dbCol] of Object.entries(COLUMN_MAP)) {
          ciMap.set(normalise(excelCol), dbCol);
        }

        // Map columns
        const mappedRows = rawRows.map(row => {
          const mapped: Record<string, unknown> = {};
          for (const [key, value] of Object.entries(row)) {
            const dbCol = ciMap.get(normalise(key));
            if (dbCol) {
              mapped[dbCol] = value;
            }
          }
          return mapped;
        });

        // Check mandatory columns
        const firstRow = mappedRows[0] || {};
        const presentCols = Object.keys(firstRow);
        const missingCols = MANDATORY_COLUMNS.filter(c => !presentCols.includes(c));

        if (missingCols.length > 0) {
          resolve({
            uploadId: '',
            rowCount: 0,
            records: [],
            errors: missingCols.map(c => `Missing mandatory column: ${c}`),
          });
          return;
        }

        // Coerce numerics
        const records = mappedRows.map(row => {
          const cleaned = { ...row };
          for (const col of NUMERIC_COLS) {
            if (col in cleaned) {
              const val = Number(cleaned[col]);
              cleaned[col] = isNaN(val) ? 0 : val;
            }
          }
          return cleaned;
        });

        const uploadId = crypto.randomUUID();

        resolve({
          uploadId,
          rowCount: records.length,
          records: records.map(r => ({ ...r, upload_id: uploadId })),
          errors: [],
        });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsArrayBuffer(file);
  });
};
