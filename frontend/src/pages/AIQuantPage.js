import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, PaperPlaneRight, Robot, Spinner } from "@phosphor-icons/react";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const QUICK_PROMPTS = [
  "What's the best strategy for BTC right now?",
  "Analyze ETH/USDT price action",
  "Top 3 altcoins for swing trading",
  "Is the market bullish or bearish?",
];

export default function AIQuantPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [response, setResponse] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (text) => {
    const q = text || query;
    if (!q.trim()) return;
    setError("");
    setResponse("");
    setLoading(true);
    try {
      const { data } = await axios.post(
        `${API}/ai-quant`,
        { query: q, coins: [] },
        { withCredentials: true }
      );
      setResponse(data.response || "No response");
    } catch (e) {
      setError(e.response?.data?.detail || "Failed to get AI analysis. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div data-testid="ai-quant-page" className="min-h-screen bg-white dark:bg-[#0B0F19]">
      {/* Header */}
      <div className="sticky top-0 z-50 backdrop-blur-xl bg-white/80 dark:bg-[#0B0F19]/80 border-b border-slate-200/50 dark:border-slate-800/50 px-4 py-3 flex items-center gap-3">
        <button
          data-testid="ai-back-button"
          onClick={() => navigate("/")}
          className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <ArrowLeft size={20} className="text-slate-600 dark:text-slate-400" />
        </button>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-cyan-50 dark:bg-cyan-900/30 rounded-full flex items-center justify-center">
            <Robot size={18} className="text-cyan-600 dark:text-cyan-400" weight="duotone" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900 dark:text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>
              AI Quant
            </h1>
            <p className="text-[10px] text-slate-400">Clevva AI — Powered by Gemini 3 Flash</p>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        {/* Quick Prompts */}
        <div>
          <p className="text-xs uppercase tracking-[0.1em] text-slate-400 dark:text-slate-500 font-medium mb-3" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Quick Analysis
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                data-testid={`quick-prompt-${prompt.slice(0, 20).replace(/\s/g, '-').toLowerCase()}`}
                onClick={() => {
                  setQuery(prompt);
                  handleSubmit(prompt);
                }}
                disabled={loading}
                className="text-left text-sm px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-[0.98] transition-all disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Query */}
        <div>
          <p className="text-xs uppercase tracking-[0.1em] text-slate-400 dark:text-slate-500 font-medium mb-3" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Custom Query
          </p>
          <div className="flex gap-2">
            <input
              data-testid="ai-query-input"
              type="text"
              placeholder="Ask anything about crypto markets..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
              className="flex-1 h-11 px-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
            />
            <button
              data-testid="ai-submit-button"
              onClick={() => handleSubmit()}
              disabled={loading || !query.trim()}
              className="h-11 px-5 rounded-xl bg-[#2563EB] dark:bg-[#3B82F6] text-white text-sm font-medium hover:opacity-90 active:scale-95 transition-all disabled:opacity-50 flex items-center gap-1.5"
            >
              {loading ? <Spinner size={16} className="animate-spin" /> : <PaperPlaneRight size={16} weight="fill" />}
              Analyze
            </button>
          </div>
        </div>

        {/* Response */}
        {error && (
          <div data-testid="ai-error" className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm p-4 rounded-xl">
            {error}
          </div>
        )}

        {response && (
          <div data-testid="ai-response" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5">
            <div className="flex items-center gap-2 mb-3">
              <Robot size={16} className="text-cyan-600 dark:text-cyan-400" weight="duotone" />
              <span className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">AI Analysis</span>
            </div>
            <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
              {response}
            </div>
          </div>
        )}

        {loading && !response && (
          <div className="flex flex-col items-center py-12">
            <Spinner size={28} className="text-[#2563EB] dark:text-[#3B82F6] animate-spin mb-3" />
            <p className="text-sm text-slate-400">Analyzing market data...</p>
          </div>
        )}
      </div>
    </div>
  );
}
