import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Globe, MessageSquare, Send, Sparkles, Trash2, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';

type Persona = 'engineering' | 'budget' | 'compliance';
type Tier = 'fast' | 'balanced' | 'deep' | 'search';

interface GroundedSource {
  title: string;
  uri: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  modelUsed?: string;
  sources?: GroundedSource[];
  searchQueries?: string[];
}

const STARTER_PROMPTS: Record<Persona, string[]> = {
  engineering: [
    'Compare 16 SWG GI vs Corten steel for a Karur sleeper coach',
    'Recommended wheelbase and overhang for 36-berth 12M chassis',
    'What happens during Stage 6 Structural Frame & Stage 12 Internal QA?',
  ],
  budget: [
    'Estimate Standard vs Premium BOQ difference for a 32-Ft Container Lorry',
    'How much 18% GST and contingency should I hold for ₹22L bus coach?',
    'Key cost drivers when upgrading to Hardox-450 mining tipper body',
  ],
  compliance: [
    'List mandatory AIS-052 emergency exit & FDSS rules for sleeper buses',
    'Latest AIS-063 school bus requirements for Tamil Nadu RTO passing',
    'What is Form 22A and RUPD/SUPD verification at delivery?',
  ],
};

export function ChassisAssistantWidget() {
  const location = useLocation();
  const is3dViewport = location.pathname === '/3d-studio';

  const [open, setOpen] = useState(false);
  const [persona, setPersona] = useState<Persona>('engineering');
  const [tier, setTier] = useState<Tier>('balanced');
  const [enableSearch, setEnableSearch] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const listEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open, loading]);

  const sendMessage = async (rawText?: string) => {
    const trimmed = (rawText ?? input).trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!rawText) setInput('');
    setErrorMsg(null);
    setLoading(true);

    try {
      const res = await fetch('/api/v1/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          persona,
          tier: enableSearch ? 'search' : tier,
          enableSearch,
          vehicleContext: `User is currently viewing route: ${location.pathname}`,
        }),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        reply?: string;
        modelUsed?: string;
        sources?: GroundedSource[];
        searchQueries?: string[];
        error?: string;
      };

      if (!res.ok || !payload.ok || !payload.reply) {
        throw new Error(payload.error || `Request failed with HTTP ${res.status}`);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: payload.reply!,
          modelUsed: payload.modelUsed,
          sources: payload.sources ?? [],
          searchQueries: payload.searchQueries ?? [],
        },
      ]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach Gemini assistant.');
    } finally {
      setLoading(false);
    }
  };

  // Keep 3D viewport clean when viewing full-bleed 3D bay
  if (is3dViewport && !open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 right-4 z-20 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0E2035]/95 border border-white/20 text-xs font-semibold text-white hover:border-[#F28C28] shadow-lg cursor-pointer"
      >
        <MessageSquare className="w-3.5 h-3.5 text-[#F28C28]" />
        <span className="hidden sm:inline">Engineering AI</span>
      </button>
    );
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setTimeout(() => inputRef.current?.focus(), 60);
          }}
          aria-label="Open CHASSISCRAFT Engineering & Search Advisor"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#142B45] text-white border border-[#F28C28]/40 shadow-xl hover:bg-[#1D3A5C] transition-colors cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-[#F28C28]" />
          <span className="text-xs font-semibold tracking-wide">AI Body Advisor</span>
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="CHASSISCRAFT Gemini Advisor"
          className="fixed bottom-5 right-5 z-50 w-[calc(100vw-2.5rem)] sm:w-[440px] h-[min(640px,calc(100vh-3rem))] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="bg-[#0E2035] text-white px-4 py-3.5 border-b border-white/15 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F28C28]">
                CHASSISCRAFT Advisor
              </p>
              <h2 className="font-display text-sm font-bold text-white">
                Coach Engineering, BOQ &amp; Search Assistant
              </h2>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setErrorMsg(null);
                  }}
                  title="Clear conversation"
                  aria-label="Clear conversation"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close AI Advisor"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Persona & Model / Search Grounding Controls */}
          <div className="bg-[#F5F7FA] border-b border-slate-200 px-3.5 py-2.5 space-y-2">
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'engineering', label: 'Body Engineer' },
                  { id: 'budget', label: 'BOQ Analyst' },
                  { id: 'compliance', label: 'RTO & AIS' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPersona(p.id)}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    persona === p.id
                      ? 'bg-[#142B45] text-white'
                      : 'bg-white text-[#142B45] border border-slate-200 hover:border-[#142B45]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5">
                <label htmlFor="cc-ai-tier" className="text-slate-600 font-medium">
                  Mode:
                </label>
                <select
                  id="cc-ai-tier"
                  value={tier}
                  onChange={(e) => setTier(e.target.value as Tier)}
                  disabled={enableSearch}
                  className="px-2 py-1 rounded border border-slate-300 bg-white text-[#142B45] font-medium disabled:opacity-50"
                >
                  <option value="balanced">Standard (Gemini 4 Hydrogen)</option>
                  <option value="fast">Quick Reply (3.1 Flash Lite)</option>
                  <option value="deep">Deep Analysis (Hydrogen Thinking)</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => setEnableSearch((v) => !v)}
                aria-pressed={enableSearch}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold cursor-pointer transition-colors ${
                  enableSearch
                    ? 'bg-[#F28C28] text-[#142B45] border-[#F28C28]'
                    : 'bg-white text-[#142B45] border-slate-300 hover:border-[#142B45]'
                }`}
              >
                <Globe className="w-3 h-3" />
                <span>Web Search</span>
              </button>
            </div>
          </div>

          {/* Scrollable Message Thread */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F5F7FA]">
            {messages.length === 0 ? (
              <div className="space-y-3">
                <div className="bg-white border border-slate-200 rounded-xl p-3.5 text-xs text-slate-700 leading-relaxed">
                  Ask anything about Tamil Nadu bus coach &amp; lorry body fabrication, steel gauges, 14-stage QA, or enable{' '}
                  <strong className="text-[#142B45]">Web Search</strong> for live AIS/CMVR rules and steel rate trends.
                </div>
                <p className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                  Suggested questions
                </p>
                <div className="space-y-1.5">
                  {STARTER_PROMPTS[persona].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="w-full text-left px-3 py-2 rounded-lg bg-white border border-slate-200 hover:border-[#142B45] text-xs text-[#142B45] font-medium transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-[#142B45] text-white'
                        : 'bg-white border border-slate-200 text-[#142B45]'
                    }`}
                  >
                    {msg.text}
                  </div>

                  {msg.role === 'model' && (
                    <div className="mt-1.5 max-w-[88%] space-y-1">
                      {msg.modelUsed && (
                        <p className="text-[10px] font-mono text-slate-500">
                          {msg.modelUsed}
                          {msg.sources && msg.sources.length > 0 ? ' · Grounded via Google Search' : ''}
                        </p>
                      )}
                      {msg.sources && msg.sources.length > 0 && (
                        <div className="bg-white border border-slate-200 rounded-lg p-2 space-y-1">
                          <p className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider">
                            Verified Web Sources
                          </p>
                          <ul className="space-y-1">
                            {msg.sources.slice(0, 5).map((src) => (
                              <li key={src.uri}>
                                <a
                                  href={src.uri}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] text-[#142B45] hover:text-[#C25E00] underline underline-offset-2 break-all"
                                >
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                  <span className="truncate max-w-[300px]">{src.title}</span>
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}

            {loading && (
              <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-600 inline-block">
                {enableSearch ? 'Searching web & drafting engineering reply...' : 'Generating engineering response...'}
              </div>
            )}

            {errorMsg && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-800">
                <strong className="font-semibold">AI Service Notice: </strong>
                {errorMsg}
              </div>
            )}
            <div ref={listEndRef} />
          </div>

          {/* Input Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about steel specs, AIS-052, BOQ estimates..."
              className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#142B45] text-[#142B45]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="p-2 rounded-lg bg-[#F28C28] text-[#142B45] hover:bg-[#E07C1B] disabled:opacity-45 cursor-pointer transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
