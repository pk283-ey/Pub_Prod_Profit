import { useOutletContext } from 'react-router-dom';
import { ProductRow, Filters } from '@/lib/types';
import { KPICards } from '@/components/dashboard/KPICards';
import { MonthwiseTrend } from '@/components/dashboard/MonthwiseTrend';
import { BudgetGauge } from '@/components/dashboard/BudgetGauge';
import { TopBottomNChart } from '@/components/dashboard/TopBottomNChart';
import { TherapyAreaScatter } from '@/components/dashboard/TherapyAreaScatter';
import { SalesDonut } from '@/components/dashboard/SalesDonut';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';

interface DashboardContext {
  filteredData: ProductRow[];
  allRawData: ProductRow[];
  filters: Filters;
  kpis: {
    totalSales: number;
    totalMargin: number;
    marginPct: number;
    topTherapyArea: string;
    topProductGroup: string;
    topBrand: string;
  };
  currentMonth: string | null;
}

const Dashboard = () => {
  const { filteredData, allRawData, filters, kpis, currentMonth } = useOutletContext<DashboardContext>();

  return (
    <main className="mx-auto max-w-[1440px] space-y-6 px-6 pb-12 pt-4" style={{ marginTop: '10.5rem' }}>
      <KPICards
        totalSales={kpis.totalSales}
        totalMargin={kpis.totalMargin}
        marginPct={kpis.marginPct}
        topTherapyArea={kpis.topTherapyArea}
        topProductGroup={kpis.topProductGroup}
        topBrand={kpis.topBrand}
      />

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

      <ErrorBoundary>
        <TopBottomNChart data={filteredData} filters={filters} />
      </ErrorBoundary>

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
  );
};

export default Dashboard;
