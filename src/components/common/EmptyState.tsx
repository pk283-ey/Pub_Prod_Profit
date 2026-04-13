import { BarChart3 } from 'lucide-react';

interface EmptyStateProps {
  message?: string;
}

export const EmptyState = ({ message = 'No data for selected filters' }: EmptyStateProps) => (
  <div className="flex flex-col items-center justify-center gap-3 py-12 text-muted-foreground">
    <BarChart3 className="h-12 w-12 opacity-30" />
    <p className="text-sm">{message}</p>
  </div>
);
