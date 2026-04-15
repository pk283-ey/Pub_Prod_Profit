import { useState } from 'react';
import { Sparkles, ChevronDown, ChevronUp } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { supabase } from '@/integrations/supabase/client';

interface AIInterpretationCardProps {
  prompt: string;
  uploadId: string | null;
  dataContext?: string;
}

export const AIInterpretationCard = ({ prompt, uploadId, dataContext }: AIInterpretationCardProps) => {
  const [interpretation, setInterpretation] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(true);

  const fetchInterpretation = async () => {
    if (interpretation) { setExpanded(!expanded); return; }
    setLoading(true);
    try {
      const fullPrompt = dataContext
        ? `${prompt}\n\nData context:\n${dataContext}`
        : prompt;

      const { data: result, error } = await supabase.functions.invoke('ai-chat', {
        body: {
          messages: [{ role: 'user', content: fullPrompt }],
          mode: 'chat',
          uploadId,
        },
      });
      if (error) throw error;
      setInterpretation(result.response || 'No interpretation available.');
      setExpanded(true);
    } catch (err: any) {
      setInterpretation(`Error: ${err.message}`);
    }
    setLoading(false);
  };

  return (
    <div className="rounded-lg border border-border bg-card">
      <button
        onClick={fetchInterpretation}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
        disabled={loading}
      >
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium text-foreground">AI Interpretation</span>
        </div>
        {loading ? (
          <div className="flex gap-1">
            <div className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:0ms]" />
            <div className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:150ms]" />
            <div className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:300ms]" />
          </div>
        ) : interpretation ? (
          expanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />
        ) : (
          <span className="text-xs text-primary">Click to generate</span>
        )}
      </button>
      {expanded && interpretation && (
        <div className="border-t border-border px-4 py-3">
          <div className="prose prose-sm max-w-none dark:prose-invert">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{interpretation}</ReactMarkdown>
          </div>
        </div>
      )}
    </div>
  );
};
