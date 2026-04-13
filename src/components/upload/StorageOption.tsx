import { Database, MonitorSmartphone } from 'lucide-react';

interface StorageOptionProps {
  value: 'session' | 'supabase';
  onChange: (v: 'session' | 'supabase') => void;
  description: string;
  onDescriptionChange: (v: string) => void;
}

export const StorageOption = ({ value, onChange, description, onDescriptionChange }: StorageOptionProps) => (
  <div className="space-y-3">
    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Storage Option</p>
    <div className="grid grid-cols-2 gap-3">
      <button
        onClick={() => onChange('session')}
        className={`flex items-start gap-3 rounded-lg border p-4 text-left transition-all ${
          value === 'session' ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border hover:border-primary/30'
        }`}
      >
        <MonitorSmartphone className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div>
          <p className="text-sm font-medium">Process in session only</p>
          <p className="mt-1 text-xs text-muted-foreground">Fast and private. Data stays in browser memory.</p>
        </div>
      </button>
      <button
        onClick={() => onChange('supabase')}
        className={`flex items-start gap-3 rounded-lg border p-4 text-left transition-all ${
          value === 'supabase' ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border hover:border-primary/30'
        }`}
      >
        <Database className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div>
          <p className="text-sm font-medium">Save for future sessions</p>
          <p className="mt-1 text-xs text-muted-foreground">Persist to database for reuse later.</p>
        </div>
      </button>
    </div>
    {value === 'supabase' && (
      <input
        type="text"
        placeholder="Optional session label..."
        value={description}
        onChange={e => onDescriptionChange(e.target.value)}
        className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
      />
    )}
  </div>
);
