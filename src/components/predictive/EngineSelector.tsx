import { TrendingUp, Dice5 } from 'lucide-react';

interface EngineSelectorProps {
  engine: 'forecast' | 'montecarlo';
  onChange: (e: 'forecast' | 'montecarlo') => void;
}

export const EngineSelector = ({ engine, onChange }: EngineSelectorProps) => (
  <div className="grid grid-cols-2 gap-4">
    <button
      onClick={() => onChange('forecast')}
      className={`flex items-center gap-3 rounded-xl border-2 p-4 text-left transition-all ${
        engine === 'forecast'
          ? 'border-primary bg-primary/5 shadow-sm'
          : 'border-border bg-card hover:border-primary/30'
      }`}
    >
      <div className={`rounded-lg p-2 ${engine === 'forecast' ? 'bg-primary/10' : 'bg-muted'}`}>
        <TrendingUp className={`h-5 w-5 ${engine === 'forecast' ? 'text-primary' : 'text-muted-foreground'}`} />
      </div>
      <div>
        <div className="font-medium text-foreground">Time-Series Forecasting</div>
        <div className="text-xs text-muted-foreground">Holt-Winters with confidence bands</div>
      </div>
    </button>
    <button
      onClick={() => onChange('montecarlo')}
      className={`flex items-center gap-3 rounded-xl border-2 p-4 text-left transition-all ${
        engine === 'montecarlo'
          ? 'border-primary bg-primary/5 shadow-sm'
          : 'border-border bg-card hover:border-primary/30'
      }`}
    >
      <div className={`rounded-lg p-2 ${engine === 'montecarlo' ? 'bg-primary/10' : 'bg-muted'}`}>
        <Dice5 className={`h-5 w-5 ${engine === 'montecarlo' ? 'text-primary' : 'text-muted-foreground'}`} />
      </div>
      <div>
        <div className="font-medium text-foreground">Monte Carlo Simulation</div>
        <div className="text-xs text-muted-foreground">Probability analysis with fan charts</div>
      </div>
    </button>
  </div>
);
