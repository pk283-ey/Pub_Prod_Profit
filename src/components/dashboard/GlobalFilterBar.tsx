import { useState } from 'react';
import { X } from 'lucide-react';
import { Filters } from '@/lib/types';

interface GlobalFilterBarProps {
  filters: Filters;
  setFilters: (f: Filters) => void;
  options: {
    sbus: string[];
    fiscalYears: number[];
    scenarios: string[];
    fiscalQuarters: string[];
    therapyAreas: string[];
  };
}

export const GlobalFilterBar = ({ filters, setFilters, options }: GlobalFilterBarProps) => {
  const activeCount = [
    filters.sbu.length > 0,
    filters.scenarios.length !== options.scenarios.length,
    filters.fiscalQuarters.length !== 4,
    filters.therapyAreas.length > 0,
  ].filter(Boolean).length;

  const toggleChip = (field: 'scenarios' | 'fiscalQuarters', value: string) => {
    const current = filters[field];
    const next = current.includes(value) ? current.filter(v => v !== value) : [...current, value];
    setFilters({ ...filters, [field]: next });
  };

  const clearAll = () => setFilters({
    sbu: [],
    fiscalYear: filters.fiscalYear,
    scenarios: options.scenarios.includes('Actuals') ? ['Actuals'] : options.scenarios.slice(0, 1),
    fiscalQuarters: ['FQ1', 'FQ2', 'FQ3', 'FQ4'],
    therapyAreas: [],
  });

  return (
    <div className="sticky top-[5.75rem] z-30 flex flex-wrap items-center gap-3 border-b border-border bg-filter-bar px-6 py-3">
      {/* SBU multi-select */}
      <FilterDropdown
        label="SBU"
        values={filters.sbu}
        options={options.sbus}
        onChange={v => setFilters({ ...filters, sbu: v })}
      />

      {/* Fiscal Year */}
      <select
        value={filters.fiscalYear ?? ''}
        onChange={e => setFilters({ ...filters, fiscalYear: e.target.value ? Number(e.target.value) : null })}
        className="rounded-md border border-border bg-card px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
      >
        {options.fiscalYears.map(y => (
          <option key={y} value={y}>FY {y}</option>
        ))}
      </select>

      {/* Scenario chips */}
      <div className="flex items-center gap-1">
        {options.scenarios.map(s => (
          <button
            key={s}
            onClick={() => toggleChip('scenarios', s)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
              filters.scenarios.includes(s)
                ? 'bg-primary text-primary-foreground'
                : 'border border-border bg-card text-muted-foreground hover:border-primary/30'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Quarter chips */}
      <div className="flex items-center gap-1">
        {options.fiscalQuarters.map(q => (
          <button
            key={q}
            onClick={() => toggleChip('fiscalQuarters', q)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
              filters.fiscalQuarters.includes(q)
                ? 'bg-primary text-primary-foreground'
                : 'border border-border bg-card text-muted-foreground hover:border-primary/30'
            }`}
          >
            {q}
          </button>
        ))}
      </div>

      {/* Therapy Area */}
      <FilterDropdown
        label="Therapy Area"
        values={filters.therapyAreas}
        options={options.therapyAreas}
        onChange={v => setFilters({ ...filters, therapyAreas: v })}
      />

      {/* Clear + badge */}
      <div className="ml-auto flex items-center gap-2">
        {activeCount > 0 && (
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
            Filters ({activeCount})
          </span>
        )}
        <button onClick={clearAll} className="text-xs text-primary hover:underline">Clear All</button>
      </div>
    </div>
  );
};

// Simple multi-select dropdown
const FilterDropdown = ({
  label, values, options, onChange,
}: {
  label: string;
  values: string[];
  options: string[];
  onChange: (v: string[]) => void;
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-sm text-foreground hover:border-primary/30"
      >
        {label}
        {values.length > 0 && (
          <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] text-primary-foreground">{values.length}</span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-50" onClick={() => setOpen(false)} />
          <div className="absolute top-full left-0 z-50 mt-1 max-h-60 min-w-[200px] overflow-y-auto rounded-md border border-border bg-card p-1 shadow-lg">
            {options.map(opt => (
              <label key={opt} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted">
                <input
                  type="checkbox"
                  checked={values.includes(opt)}
                  onChange={() => {
                    onChange(values.includes(opt) ? values.filter(v => v !== opt) : [...values, opt]);
                  }}
                  className="rounded border-border"
                />
                {opt}
              </label>
            ))}
            {values.length > 0 && (
              <button onClick={() => onChange([])} className="w-full px-2 py-1 text-left text-xs text-primary hover:underline">
                Clear
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
};

