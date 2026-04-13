import { Check, Loader2, AlertCircle } from 'lucide-react';

export type StepStatus = 'pending' | 'active' | 'done' | 'error';

export interface Step {
  label: string;
  status: StepStatus;
  detail?: string;
}

interface ProgressStepperProps {
  steps: Step[];
}

export const ProgressStepper = ({ steps }: ProgressStepperProps) => (
  <div className="space-y-3 rounded-lg border border-border bg-card p-6">
    {steps.map((step, i) => (
      <div key={i} className="flex items-center gap-3">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border">
          {step.status === 'done' && <Check className="h-4 w-4 text-success" />}
          {step.status === 'active' && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
          {step.status === 'error' && <AlertCircle className="h-4 w-4 text-destructive" />}
          {step.status === 'pending' && <span className="text-xs text-muted-foreground">{i + 1}</span>}
        </div>
        <div className="flex-1">
          <p className={`text-sm ${step.status === 'active' ? 'font-medium text-foreground' : 'text-muted-foreground'}`}>
            {step.label}
          </p>
          {step.detail && <p className="text-xs text-muted-foreground">{step.detail}</p>}
        </div>
      </div>
    ))}
  </div>
);
