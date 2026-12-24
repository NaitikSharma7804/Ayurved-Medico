'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, X } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { webApi } from '@/lib/api';

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
}

function renderFormatted(text: string): React.ReactNode {
  const normalized = text.replace(/^[*-]\s+/gm, '• ');
  const parts = normalized.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-inherit">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-inherit">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="rounded bg-cream-200 px-1 py-0.5 font-mono text-[11px]">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function AssistantDialog({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const isDoctor = Boolean(user?.roles?.includes('DOCTOR'));
  const isAdmin = Boolean(
    user?.roles?.some((r) => ['SUPER_ADMIN', 'COLLEGE_ADMIN'].includes(r)),
  );

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [mode, setMode] = useState<'gemini' | 'builtin' | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      content:
        'Namaste! I am the PAMCH Help Assistant. Ask me anything about using video consultations, prescriptions, medicine orders, receipts, or general Ayurvedic guidance.',
    },
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const quickPrompts = isDoctor
    ? [
        'How do I join a patient video call?',
        'How to prescribe multiple medicines?',
        'How does QR verification work?',
      ]
    : isAdmin
      ? [
          'How do I update order status & tracking?',
          'How do I toggle store switches?',
        ]
      : [
          'How do I start a video consultation?',
          'How do I download my receipt PDF?',
          'How do I order medicines & pay?',
        ];

  async function sendMessage(text: string) {
    const clean = text.trim();
    if (!clean || sending) return;
    setInput('');
    const priorHistory = messages.slice(-8);
    setMessages((prev) => [...prev, { role: 'user' as const, content: clean }]);
    setSending(true);
    try {
      const res = await webApi.post<{
        reply: string;
        mode: 'gemini' | 'builtin';
      }>('/assistant/chat', {
        message: clean,
        history: priorHistory,
      });
      setMode(res.mode);
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Unable to reach assistant right now. Please try again in a moment.',
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    sendMessage(input);
  }

  return (
    <div
      className="flex h-[480px] w-[340px] max-w-[92vw] flex-col overflow-hidden rounded-3xl border border-cream-300 bg-white shadow-2xl"
      role="dialog"
      aria-label="PAMCH Assistant"
    >
      {/* Header */}
      <div className="flex items-center justify-between bg-forest-900 px-4 py-3.5 text-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-saffron-500">
            <Sparkles className="h-4 w-4 text-white" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-bold leading-tight">PAMCH Assistant</p>
            <p className="text-[10px] text-cream-100/80">
              {mode === 'gemini' ? 'Powered by Google Gemini' : 'Help & Platform Guide'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 hover:bg-white/15"
          aria-label="Close assistant"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto bg-cream-50 p-3.5 text-xs leading-relaxed">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 ${
                m.role === 'user'
                  ? 'bg-forest-900 text-white'
                  : 'border border-cream-300 bg-white text-ink-900 shadow-sm'
              }`}
            >
              {m.role === 'assistant' ? renderFormatted(m.content) : m.content}
            </div>
          </div>
        ))}
        {sending && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-cream-300 bg-white px-3.5 py-2 text-ink-500">
              Thinking...
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick prompts */}
      <div className="flex gap-1.5 overflow-x-auto border-t border-cream-200 bg-white px-3 py-2">
        {quickPrompts.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => sendMessage(p)}
            className="shrink-0 rounded-full border border-forest-900/20 bg-forest-50 px-2.5 py-1 text-[10px] font-semibold text-forest-900 hover:bg-forest-100"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="flex gap-2 border-t border-cream-300 bg-white p-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask any question (EN / HI)..."
          className="flex-1 rounded-xl border border-cream-300 px-3 py-2 text-xs focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-forest-900 text-white disabled:opacity-40"
          aria-label="Send message"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      <p className="border-t border-cream-200 bg-cream-50 px-3 py-1.5 text-center text-[9px] text-ink-500">
        Guidance only — not medical diagnosis or prescriptions.
      </p>
    </div>
  );
}
