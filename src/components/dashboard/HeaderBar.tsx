import { RefreshCw, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface HeaderBarProps {
  fileName: string;
  onAskAI: () => void;
}

export const HeaderBar = ({ fileName, onAskAI }: HeaderBarProps) => {
  const navigate = useNavigate();
  return (
    <header className="fixed top-0 left-0 right-0 z-50 flex h-14 items-center justify-between border-b-2 border-primary bg-card px-6">
      <div className="flex items-center gap-3">
        <h1 className="text-base font-semibold text-foreground">VaPM Product Profitability</h1>
        {fileName && (
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{fileName}</span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Replace Data
        </button>
        <button
          onClick={onAskAI}
          className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Ask AI
        </button>
      </div>
    </header>
  );
};
