import { FileSpreadsheet, Calendar } from 'lucide-react';

interface Session {
  upload_id: string;
  file_name: string | null;
  row_count: number | null;
  uploaded_at: string | null;
  description: string | null;
}

interface PreviousSessionsProps {
  sessions: Session[];
  onSelect: (uploadId: string) => void;
  loading?: boolean;
}

export const PreviousSessions = ({ sessions, onSelect, loading }: PreviousSessionsProps) => {
  if (loading) return (
    <div className="space-y-2">
      {[1, 2, 3].map(i => <div key={i} className="h-14 animate-pulse-skeleton rounded-md bg-muted" />)}
    </div>
  );

  if (!sessions.length) return null;

  return (
    <div className="space-y-3">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Previous Sessions</p>
      <div className="space-y-2">
        {sessions.map(s => (
          <button
            key={s.upload_id}
            onClick={() => onSelect(s.upload_id)}
            className="flex w-full items-center gap-3 rounded-lg border border-border bg-card p-3 text-left transition-all hover:border-primary/30 hover:bg-primary/5"
          >
            <FileSpreadsheet className="h-5 w-5 shrink-0 text-primary" />
            <div className="flex-1 min-w-0">
              <p className="truncate text-sm font-medium">{s.file_name || 'Untitled'}</p>
              <p className="text-xs text-muted-foreground">
                {s.row_count?.toLocaleString()} rows {s.description ? `· ${s.description}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Calendar className="h-3 w-3" />
              {s.uploaded_at ? new Date(s.uploaded_at).toLocaleDateString() : ''}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
