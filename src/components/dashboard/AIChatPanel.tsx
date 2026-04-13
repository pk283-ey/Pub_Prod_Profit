import { useState, useRef, useEffect, useCallback } from 'react';
import { X, Sparkles, Send, Lightbulb, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { ProductRow, Filters } from '@/lib/types';
import { formatMoney, formatPct } from '@/lib/formatters';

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

  const buildContext = useCallback(() => {
    // Provide column names from the raw data
    const columnNames = data.length > 0 ? Object.keys(data[0]) : [];

    const totalSales = data.reduce((s, r) => s + (r.sales || 0), 0);
    const totalMargin = data.reduce((s, r) => s + (r.margin || 0), 0);
    const budgetRows = data.filter(r => r.scenario === 'Budgeted');
    const budgetSales = budgetRows.reduce((s, r) => s + (r.sales || 0), 0);

    // Top therapy areas
    const taMap = new Map<string, { sales: number; margin: number }>();
    data.forEach(r => {
      if (!r.therapy_area) return;
      const ex = taMap.get(r.therapy_area) || { sales: 0, margin: 0 };
      ex.sales += r.sales || 0;
      ex.margin += r.margin || 0;
      taMap.set(r.therapy_area, ex);
    });
    const topTAs = Array.from(taMap.entries())
      .map(([name, v]) => ({ name, sales: v.sales, margin_pct: v.sales ? (v.margin / v.sales) * 100 : 0 }))
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 5);

    // Month trend
    const monthMap = new Map<string, { sales: number; margin: number }>();
    data.filter(r => r.scenario !== 'Budgeted').forEach(r => {
      if (!r.month_name) return;
      const ex = monthMap.get(r.month_name) || { sales: 0, margin: 0 };
      ex.sales += r.sales || 0;
      ex.margin += r.margin || 0;
      monthMap.set(r.month_name, ex);
    });

    // Unique dimension values for context
    const uniqueValues: Record<string, string[]> = {};
    const dimensionCols = ['therapy_area', 'product_group', 'brand_group', 'dosage_form', 'scenario', 'region', 'country', 'sbu', 'division', 'segment', 'sales_channel', 'platform', 'acute_chronic'];
    dimensionCols.forEach(col => {
      const vals = [...new Set(data.map(r => (r as any)[col]).filter(Boolean))];
      if (vals.length > 0) uniqueValues[col] = vals.slice(0, 30);
    });

    // Sample rows (first 10) for granular data access
    const sampleRows = data.slice(0, 10).map(r => {
      const row: Record<string, any> = {};
      columnNames.forEach(col => { row[col] = (r as any)[col]; });
      return row;
    });

    return {
      total_rows: data.length,
      columns: columnNames,
      filters_applied: filters,
      kpis: {
        total_sales: Math.round(totalSales * 100) / 100,
        total_margin: Math.round(totalMargin * 100) / 100,
        margin_pct: totalSales ? Math.round((totalMargin / totalSales) * 10000) / 100 : 0,
        budget_sales: Math.round(budgetSales * 100) / 100,
        budget_achievement_pct: budgetSales ? Math.round((totalSales / budgetSales) * 10000) / 100 : 0,
      },
      top_therapy_areas: topTAs,
      month_trend: Array.from(monthMap.entries()).map(([m, v]) => ({
        month: m,
        sales: Math.round(v.sales),
        margin: Math.round(v.margin),
        margin_pct: v.sales ? Math.round((v.margin / v.sales) * 10000) / 100 : 0,
      })),
      unique_dimension_values: uniqueValues,
      sample_rows: sampleRows,
    };
  }, [data, filters]);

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
      const ctx = buildContext();
      const { data: result, error } = await supabase.functions.invoke('ai-chat', {
        body: {
          messages: [{ role: 'user', content: 'Generate auto-insights' }],
          dataContext: ctx,
          mode: 'insights',
          uploadId,
        },
      });
      if (error) throw error;
      const parsed = typeof result.response === 'string' ? JSON.parse(result.response) : result.response;
      if (Array.isArray(parsed)) setInsights(parsed);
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
      const ctx = buildContext();
      const { data: result, error } = await supabase.functions.invoke('ai-chat', {
        body: {
          messages: newMessages,
          dataContext: ctx,
          mode: 'chat',
          uploadId,
        },
      });
      if (error) throw error;
      setMessages([...newMessages, { role: 'assistant', content: result.response }]);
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
      {/* Backdrop */}
      <div className="fixed inset-0 z-50 bg-black/30" onClick={onClose} />
      
      {/* Panel */}
      <div className="fixed right-0 top-0 z-50 flex h-full w-[400px] flex-col border-l border-border bg-card shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="font-medium text-foreground">AI Analyst</span>
            </div>
            <p className="text-[11px] text-muted-foreground">Powered by Claude</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => { setMessages([]); setInsights([]); setInsightsLoaded(false); }} className="text-xs text-muted-foreground hover:text-foreground">
              Clear chat
            </button>
            <button onClick={onClose} className="rounded p-1 hover:bg-muted">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {/* Auto insights */}
          {insights.map((insight, i) => (
            <div key={i} className="rounded-md bg-primary/5 border-l-[3px] border-primary p-3">
              <div className="flex items-start gap-2">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <p className="text-sm text-foreground">{insight}</p>
              </div>
            </div>
          ))}

          {/* Messages */}
          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-card text-foreground'
              }`}>
                {msg.content}
              </div>
            </div>
          ))}

          {/* Typing indicator */}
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
