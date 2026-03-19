'use client';

import { Sparkles, Loader2, MessageSquareText } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface AiInsightsProps {
  explanation: string | null;
  loading: boolean;
}

export default function AiInsights({ explanation, loading }: AiInsightsProps) {
  return (
    <div className="premium-card p-8 h-full flex flex-col">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 rounded-lg bg-[var(--primary)]/10 border border-[var(--primary)]/20 text-[var(--primary)]">
          <Sparkles className="w-5 h-5" />
        </div>
        <h3 className="text-xl font-black text-[var(--foreground)] tracking-tight">AI Portfolio Insights</h3>
      </div>

      <div className="flex-1 flex flex-col justify-center">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-[var(--primary)] mb-4" />
            <p className="text-sm font-bold text-[var(--muted-foreground)] uppercase tracking-widest">
              Analyzing positions...
            </p>
          </div>
        ) : explanation ? (
          <div className="prose prose-sm dark:prose-invert max-w-none text-[var(--foreground)] leading-relaxed animate-in fade-in slide-in-from-bottom-2 duration-500 break-words overflow-hidden">
            <ReactMarkdown>{explanation}</ReactMarkdown>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-12 text-center opacity-40">
            <MessageSquareText className="w-12 h-12 mb-4" />
            <p className="text-sm font-medium">Analyze a wallet to see AI insights.</p>
          </div>
        )}
      </div>

      <div className="mt-8 pt-6 border-top border-[var(--border)] border-dashed">
        <p className="text-[10px] uppercase font-black tracking-widest text-[var(--muted-foreground)] flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          Powered by GPT-4o Intelligence
        </p>
      </div>
    </div>
  );
}
