import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate, Outlet, useLocation } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useProductData } from '@/hooks/useProductData';
import { useFilteredAggregations } from '@/hooks/useFilteredData';
import { ProductRow } from '@/lib/types';
import { HeaderBar } from '@/components/dashboard/HeaderBar';
import { GlobalFilterBar } from '@/components/dashboard/GlobalFilterBar';
import { AIChatPanel } from '@/components/dashboard/AIChatPanel';
import { ChartSkeleton } from '@/components/common/ChartSkeleton';
import { BarChart3, TrendingUp } from 'lucide-react';

const DashboardShell = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const uploadId = searchParams.get('upload_id');
  const source = searchParams.get('source') || 'session';
  const fileNameParam = searchParams.get('file') || '';
  const [loading, setLoading] = useState(true);
  const [aiOpen, setAiOpen] = useState(false);

  const { filteredData, filters, setFilters, filterOptions, loadData, fileName, data: allRawData } = useProductData();
  const { kpis, monthTrend, currentMonth } = useFilteredAggregations(filteredData);

  const isOverview = !location.pathname.includes('/predict');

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

  const queryString = location.search;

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

      {/* Tab bar */}
      <div className="fixed top-14 left-0 right-0 z-40 flex items-center gap-1 border-b border-border bg-card px-6">
        <button
          onClick={() => navigate(`/dashboard/overview${queryString}`)}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
            isOverview
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          Dashboard
        </button>
        <button
          onClick={() => navigate(`/dashboard/predict${queryString}`)}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
            !isOverview
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <TrendingUp className="h-4 w-4" />
          Predictive Engine
        </button>
      </div>

      {isOverview && (
        <GlobalFilterBar filters={filters} setFilters={setFilters} options={filterOptions} />
      )}

      <Outlet context={{
        filteredData,
        allRawData,
        filters,
        setFilters,
        filterOptions,
        kpis,
        monthTrend,
        currentMonth,
        fileName,
        uploadId,
      }} />

      <AIChatPanel open={aiOpen} onClose={() => setAiOpen(false)} data={filteredData} filters={filters} uploadId={uploadId} />
    </div>
  );
};

export default DashboardShell;
