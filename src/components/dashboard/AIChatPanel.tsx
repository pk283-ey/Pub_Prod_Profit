import { useState, useRef, useEffect, useCallback } from 'react';
import { X, Sparkles, Send, Lightbulb } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { supabase } from '@/integrations/supabase/client';
import { ProductRow, Filters } from '@/lib/types';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface AIChatPanelProps {
  open: boolean;
  onClose: () => void;
  data: ProductRow[];
  filters: Filters;
  uploadId: string | null;
}

export const AIChatPanel = ({ open, onClose, data, filters, uploadId }: AIChatPanelProps) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [insights, setInsights] = useState<string[]>([]);
  const [insightsLoaded, setInsightsLoaded] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-insights on first open
  useEffect(() => {
    if (open && !insightsLoaded && data.length > 0) {
      setInsightsLoaded(true);
      fetchInsights();
    }
  }, [open, data.length, insightsLoaded]);

  const fetchInsights = async () => {
    setLoading(true);
    try {
      const { data: result, error } = await supabase.functions.invoke('ai-chat', {
        body: {
          messages: [{ role: 'user', content: 'Generate auto-insights' }],
          mode: 'insights',
          uploadId,
        },
      });
      if (error) throw error;
      if (result.error) {
        console.warn('Insights unavailable:', result.error);
      } else {
        let raw = result.response;
        // Strip markdown code fences if present
        if (typeof raw === 'string') {
          raw = raw.replace(/^```(?:json)?\s*\n?/i, '').replace(/\n?```\s*$/i, '').trim();
        }
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (Array.isArray(parsed)) setInsights(parsed);
      }
    } catch (err) {
      console.error('Insights error:', err);
    }
    setLoading(false);
  };

  const sendMessage = async () => {
    if (!input.trim() || loading) return;
    const userMsg: Message = { role: 'user', content: input.trim() };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput('');
    setLoading(true);

    try {
      const { data: result, error } = await supabase.functions.invoke('ai-chat', {
        body: {
          messages: newMessages,
          mode: 'chat',
          uploadId,
        },
      });
      if (error) throw error;
      if (result.error) {
        const errorMsg = result.retryable
          ? `⏳ ${result.error}`
          : `❌ ${result.error}`;
        setMessages([...newMessages, { role: 'assistant', content: errorMsg }]);
      } else {
        setMessages([...newMessages, { role: 'assistant', content: result.response }]);
      }
    } catch (err: any) {
      setMessages([...newMessages, { role: 'assistant', content: `Error: ${err.message || 'Failed to get response'}` }]);
    }
    setLoading(false);
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/30" onClick={onClose} />
      <div className="fixed right-0 top-0 z-50 flex h-full w-[420px] flex-col border-l border-border bg-card shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="font-medium text-foreground">AI Data Analyst</span>
            </div>
            <p className="text-[11px] text-muted-foreground">Full dataset access • Ask anything</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => { setMessages([]); setInsights([]); setInsightsLoaded(false); }} className="text-xs text-muted-foreground hover:text-foreground">
              Clear
            </button>
            <button onClick={onClose} className="rounded p-1 hover:bg-muted">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {insights.map((insight, i) => (
            <div key={i} className="rounded-md bg-primary/5 border-l-[3px] border-primary p-3">
              <div className="flex items-start gap-2">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <p className="text-sm text-foreground">{insight}</p>
              </div>
            </div>
          ))}

          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[90%] rounded-lg px-3 py-2 text-sm ${
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-card text-foreground'
              }`}>
                {msg.role === 'assistant' ? (
                  <div className="prose prose-sm max-w-none dark:prose-invert overflow-x-auto
                    [&_table]:w-full [&_table]:border-collapse [&_table]:text-xs [&_table]:my-2
                    [&_th]:border [&_th]:border-border [&_th]:bg-muted [&_th]:px-2 [&_th]:py-1.5 [&_th]:text-left [&_th]:font-semibold
                    [&_td]:border [&_td]:border-border [&_td]:px-2 [&_td]:py-1.5
                    [&_tr:nth-child(even)]:bg-muted/30">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                  </div>
                ) : (
                  msg.content
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex gap-1 px-3 py-2">
              <div className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:0ms]" />
              <div className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:150ms]" />
              <div className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:300ms]" />
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="border-t border-border p-3">
          <div className="flex items-center gap-2">
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && sendMessage()}
              placeholder="Ask about your data..."
              className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <button
              onClick={sendMessage}
              disabled={loading || !input.trim()}
              className="rounded-md bg-primary p-2 text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
