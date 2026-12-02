import React, { useState } from 'react';
import { ExternalLink, Globe, Search } from 'lucide-react';

interface GroundedSource {
  title: string;
  uri: string;
}

interface SearchInsightResponse {
  ok: boolean;
  summary?: string;
  modelUsed?: string;
  sources?: GroundedSource[];
  searchQueries?: string[];
  retrievedAt?: string;
  error?: string;
}

const PRESET_TOPICS = [
  {
    id: 'ais-052',
    label: 'AIS-052 & AIS-153 Bus Rules',
    query: 'AIS-052 and AIS-153 sleeper bus body code safety rules India fire suppression FDSS latest',
  },
  {
    id: 'ais-063',
    label: 'TN AIS-063 School Bus Norms',
    query: 'AIS-063 school bus body specifications Tamil Nadu RTO guidelines speed governor CCTV',
  },
  {
    id: 'steel-price',
    label: 'CRCA & Corten Steel Prices',
    query: 'Current HR CRCA and Corten steel coil sheet price per kg in India Tamil Nadu Chennai',
  },
  {
    id: 'form-22a',
    label: 'CMVR Form 22A & RUPD/SUPD',
    query: 'CMVR Form 22A commercial vehicle body builder accreditation RUPD SUPD India',
  },
];

export function LiveComplianceSearchPanel() {
  const [query, setQuery] = useState(PRESET_TOPICS[0].query);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<SearchInsightResponse | null>(null);

  const runSearch = async (targetQuery: string) => {
    const q = targetQuery.trim();
    if (q.length < 4 || loading) return;
    setQuery(q);
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/v1/ai/search-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
      });
      const data = (await res.json()) as SearchInsightResponse;
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `Search request failed (${res.status})`);
      }
      setResult(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to fetch grounded web insights.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-semibold text-[#C25E00] uppercase tracking-wider flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5" />
            <span>Google Search Grounding · Live Regulatory &amp; Steel Intelligence</span>
          </p>
          <h2 className="font-display text-lg font-bold text-[#142B45] mt-1">
            Verify Current AIS/RTO Mandates &amp; Steel Market Rates
          </h2>
        </div>
        {result?.retrievedAt && (
          <span className="font-mono text-[11px] text-slate-500">
            Grounded {new Date(result.retrievedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
      </div>

      {/* Topic Chips */}
      <div className="flex flex-wrap gap-2">
        {PRESET_TOPICS.map((topic) => (
          <button
            key={topic.id}
            type="button"
            disabled={loading}
            onClick={() => void runSearch(topic.query)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-[#F5F7FA] hover:border-[#142B45] hover:bg-amber-50 text-xs font-medium text-[#142B45] transition-colors cursor-pointer disabled:opacity-50"
          >
            {topic.label}
          </button>
        ))}
      </div>

      {/* Search Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch(query);
        }}
        className="flex flex-col sm:flex-row gap-2.5"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search live AIS-052 updates, TN RTO circulars, steel sheet prices..."
            className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#142B45] text-[#142B45]"
          />
        </div>
        <button
          type="submit"
          disabled={loading || query.trim().length < 4}
          className="px-5 py-2.5 rounded-lg bg-[#F28C28] text-[#142B45] text-xs font-semibold hover:bg-[#E07C1B] disabled:opacity-50 cursor-pointer whitespace-nowrap transition-colors"
        >
          {loading ? 'Searching Web...' : 'Run Grounded Search'}
        </button>
      </form>

      {errorMsg && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
          {errorMsg}
        </div>
      )}

      {result?.summary && (
        <div className="bg-[#F5F7FA] border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="text-sm text-[#142B45] leading-relaxed whitespace-pre-wrap">
            {result.summary}
          </div>

          {result.sources && result.sources.length > 0 && (
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                Google Search Citations ({result.sources.length})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {result.sources.map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 hover:border-[#142B45] text-xs text-[#142B45] transition-colors"
                  >
                    <span className="truncate font-medium">{src.title}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#C25E00] shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
