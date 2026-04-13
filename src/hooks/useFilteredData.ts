import { useMemo } from 'react';
import { ProductRow } from '@/lib/types';
import { sortByFiscalMonth, FISCAL_MONTH_ORDER } from '@/lib/fiscalMonth';

export const useFilteredAggregations = (data: ProductRow[]) => {
  const kpis = useMemo(() => {
    const totalSales = data.reduce((s, r) => s + (r.sales || 0), 0);
    const totalMargin = data.reduce((s, r) => s + (r.margin || 0), 0);
    const marginPct = totalSales ? (totalMargin / totalSales) * 100 : 0;

    // Top by sales
    const therapyMap = new Map<string, number>();
    const productMap = new Map<string, number>();
    const brandMap = new Map<string, number>();
    data.forEach(r => {
      if (r.therapy_area) therapyMap.set(r.therapy_area, (therapyMap.get(r.therapy_area) || 0) + (r.sales || 0));
      if (r.product_group) productMap.set(r.product_group, (productMap.get(r.product_group) || 0) + (r.sales || 0));
      if (r.brand_group) brandMap.set(r.brand_group, (brandMap.get(r.brand_group) || 0) + (r.sales || 0));
    });

    const topOf = (map: Map<string, number>) => {
      let top = '';
      let max = -Infinity;
      map.forEach((v, k) => { if (v > max) { max = v; top = k; } });
      return top;
    };

    return {
      totalSales,
      totalMargin,
      marginPct,
      topTherapyArea: topOf(therapyMap),
      topProductGroup: topOf(productMap),
      topBrand: topOf(brandMap),
    };
  }, [data]);

  const monthTrend = useMemo(() => {
    const map = new Map<string, { sales: number; margin: number }>();
    data.forEach(r => {
      const m = r.month_name || '';
      if (!m) return;
      const existing = map.get(m) || { sales: 0, margin: 0 };
      existing.sales += r.sales || 0;
      existing.margin += r.margin || 0;
      map.set(m, existing);
    });
    const arr = Array.from(map.entries()).map(([month_name, v]) => ({
      month_name,
      sales: v.sales,
      margin: v.margin,
      margin_pct: v.sales ? (v.margin / v.sales) * 100 : 0,
    }));
    return sortByFiscalMonth(arr);
  }, [data]);

  const currentMonth = useMemo(() => {
    // Latest month with Actuals data
    const actualsData = data.filter(r => r.scenario === 'Actuals');
    const months = [...new Set(actualsData.map(r => r.month_name).filter(Boolean))] as string[];
    if (!months.length) return null;
    return months.sort((a, b) =>
      FISCAL_MONTH_ORDER.indexOf(b) - FISCAL_MONTH_ORDER.indexOf(a)
    )[0];
  }, [data]);

  return { kpis, monthTrend, currentMonth };
};
