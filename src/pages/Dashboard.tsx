import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useProductData } from '@/hooks/useProductData';
import { useFilteredAggregations } from '@/hooks/useFilteredData';
import { ProductRow } from '@/lib/types';
import { HeaderBar } from '@/components/dashboard/HeaderBar';
import { GlobalFilterBar } from '@/components/dashboard/GlobalFilterBar';
import { KPICards } from '@/components/dashboard/KPICards';
import { MonthwiseTrend } from '@/components/dashboard/MonthwiseTrend';
import { BudgetGauge } from '@/components/dashboard/BudgetGauge';
import { TopBottomNChart } from '@/components/dashboard/TopBottomNChart';
import { TherapyAreaScatter } from '@/components/dashboard/TherapyAreaScatter';
import { SalesDonut } from '@/components/dashboard/SalesDonut';
import { AIChatPanel } from '@/components/dashboard/AIChatPanel';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { ChartSkeleton } from '@/components/common/ChartSkeleton';

const Dashboard = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const uploadId = searchParams.get('upload_id');
  const source = searchParams.get('source') || 'session';
  const fileNameParam = searchParams.get('file') || '';
  const [loading, setLoading] = useState(true);
  const [aiOpen, setAiOpen] = useState(false);

  const { filteredData, filters, setFilters, filterOptions, loadData, fileName, data: allRawData } = useProductData();
  const { kpis, monthTrend, currentMonth } = useFilteredAggregations(filteredData);

  useEffect(() => {
    if (!uploadId) {
      navigate('/');
      return;
    }

    const load = async () => {
      setLoading(true);
      if (source === 'session') {
        const stored = sessionStorage.getItem('vapm_data');
        if (stored) {
          const rows = JSON.parse(stored) as ProductRow[];
          loadData(rows, uploadId, decodeURIComponent(fileNameParam));
        } else {
          navigate('/');
          return;
        }
      } else {
        // Load from Supabase
        let allRows: ProductRow[] = [];
        let from = 0;
        const pageSize = 1000;
        let hasMore = true;

        while (hasMore) {
          const { data: chunk, error } = await supabase
            .from('product_data')
            .select('*')
            .eq('upload_id', uploadId)
            .range(from, from + pageSize - 1);

          if (error) { console.error(error); break; }
          if (chunk) allRows = [...allRows, ...chunk];
          hasMore = chunk?.length === pageSize;
          from += pageSize;
        }

        if (!allRows.length) {
          navigate('/');
          return;
        }

        // Get file name from session
        const { data: session } = await supabase
          .from('upload_sessions')
          .select('file_name')
          .eq('upload_id', uploadId)
          .maybeSingle();

        loadData(allRows, uploadId, session?.file_name || 'Database');
      }
      setLoading(false);
    };

    load();
  }, [uploadId, source]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="h-14 border-b-2 border-primary bg-card" />
        <div className="mx-auto max-w-[1440px] space-y-6 p-6 pt-20">
          <div className="grid grid-cols-6 gap-4">
            {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-24 animate-pulse-skeleton rounded-xl bg-muted" />)}
          </div>
          <div className="grid grid-cols-5 gap-6">
            <div className="col-span-3"><ChartSkeleton height={360} type="line" /></div>
            <div className="col-span-2"><ChartSkeleton height={360} type="gauge" /></div>
          </div>
          <ChartSkeleton height={400} type="bar" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <HeaderBar fileName={fileName} onAskAI={() => setAiOpen(true)} />
      <GlobalFilterBar filters={filters} setFilters={setFilters} options={filterOptions} />

      <main className="mx-auto max-w-[1440px] space-y-6 px-6 pb-12 pt-4" style={{ marginTop: '7.5rem' }}>
        {/* KPIs */}
        <KPICards
          totalSales={kpis.totalSales}
          totalMargin={kpis.totalMargin}
          marginPct={kpis.marginPct}
          topTherapyArea={kpis.topTherapyArea}
          topProductGroup={kpis.topProductGroup}
          topBrand={kpis.topBrand}
        />

        {/* Trend + Gauge */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <ErrorBoundary>
              <MonthwiseTrend allData={allRawData} fiscalYear={filters.fiscalYear} currentMonth={currentMonth} />
            </ErrorBoundary>
          </div>
          <div className="lg:col-span-2">
            <ErrorBoundary>
              <BudgetGauge allData={allRawData} fiscalYear={filters.fiscalYear} currentMonth={currentMonth} />
            </ErrorBoundary>
          </div>
        </div>

        {/* Top/Bottom N */}
        <ErrorBoundary>
          <TopBottomNChart data={filteredData} filters={filters} />
        </ErrorBoundary>

        {/* Scatter + Donut */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="lg:col-span-1" style={{ minWidth: 0 }}>
            <ErrorBoundary>
              <TherapyAreaScatter data={filteredData} />
            </ErrorBoundary>
          </div>
          <div className="lg:col-span-1" style={{ minWidth: 0 }}>
            <ErrorBoundary>
              <SalesDonut data={filteredData} />
            </ErrorBoundary>
          </div>
        </div>
      </main>

      {/* AI Chat */}
      <AIChatPanel open={aiOpen} onClose={() => setAiOpen(false)} data={filteredData} filters={filters} uploadId={uploadId} />
    </div>
  );
};

export default Dashboard;
