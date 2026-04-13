import { useState, useCallback, useMemo } from 'react';
import { ProductRow, Filters, DEFAULT_FILTERS } from '@/lib/types';

export const useProductData = () => {
  const [data, setData] = useState<ProductRow[]>([]);
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);

  const loadData = useCallback((rows: ProductRow[], id: string, name: string) => {
    setData(rows);
    setUploadId(id);
    setFileName(name);
    // Auto-set fiscal year to latest
    const years = [...new Set(rows.map(r => r.fiscal_year).filter(Boolean))] as number[];
    const latestYear = years.length ? Math.max(...years) : null;
    setFilters(prev => ({ ...prev, fiscalYear: latestYear }));
  }, []);

  const filteredData = useMemo(() => {
    return data.filter(row => {
      if (filters.sbu.length > 0 && !filters.sbu.includes(row.sbu || '')) return false;
      if (filters.fiscalYear && row.fiscal_year !== filters.fiscalYear) return false;
      if (filters.scenarios.length > 0 && !filters.scenarios.includes(row.scenario || '')) return false;
      if (filters.fiscalQuarters.length > 0 && !filters.fiscalQuarters.includes(row.fiscal_quarter || '')) return false;
      if (filters.therapyAreas.length > 0 && !filters.therapyAreas.includes(row.therapy_area || '')) return false;
      return true;
    });
  }, [data, filters]);

  const filterOptions = useMemo(() => ({
    sbus: [...new Set(data.map(r => r.sbu).filter(Boolean))] as string[],
    fiscalYears: [...new Set(data.map(r => r.fiscal_year).filter(Boolean))].sort() as number[],
    scenarios: [...new Set(data.map(r => r.scenario).filter(Boolean))] as string[],
    fiscalQuarters: [...new Set(data.map(r => r.fiscal_quarter).filter(Boolean))].sort() as string[],
    therapyAreas: [...new Set(data.map(r => r.therapy_area).filter(Boolean))].sort() as string[],
  }), [data]);

  return {
    data,
    filteredData,
    uploadId,
    fileName,
    filters,
    setFilters,
    filterOptions,
    loadData,
  };
};
