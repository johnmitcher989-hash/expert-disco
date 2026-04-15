import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Users, Copy, Check, ShareNetwork } from "@phosphor-icons/react";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function TeamPage() {
  const navigate = useNavigate();
  const [teamInfo, setTeamInfo] = useState(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get(`${API}/team/info`, { withCredentials: true })
      .then(({ data }) => setTeamInfo(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const copyCode = () => {
    if (teamInfo?.referral_code) {
      navigator.clipboard.writeText(teamInfo.referral_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div data-testid="team-page" className="min-h-screen bg-white dark:bg-[#0B0F19]">
      <div className="sticky top-0 z-50 backdrop-blur-xl bg-white/80 dark:bg-[#0B0F19]/80 border-b border-slate-200/50 dark:border-slate-800/50 px-4 py-3 flex items-center gap-3">
        <button data-testid="team-back" onClick={() => navigate("/")} className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
          <ArrowLeft size={20} className="text-slate-600 dark:text-slate-400" />
        </button>
        <h1 className="text-base font-bold text-slate-900 dark:text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>Team & Referral</h1>
      </div>

      <div className="max-w-md mx-auto px-4 py-6 space-y-6">
        {/* Referral Banner */}
        <div className="bg-gradient-to-br from-violet-500 to-purple-600 rounded-2xl p-6 text-white text-center">
          <ShareNetwork size={40} className="mx-auto mb-3 opacity-80" weight="duotone" />
          <h2 className="text-lg font-black" style={{ fontFamily: 'Chivo, sans-serif' }}>Invite Friends to Clevva</h2>
          <p className="text-sm opacity-80 mt-1">Earn $5 for every friend who joins and trades</p>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => <div key={i} className="h-20 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />)}
          </div>
        ) : teamInfo && (
          <>
            {/* Referral Code */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5">
              <p className="text-xs uppercase tracking-[0.1em] text-slate-400 dark:text-slate-500 font-medium mb-2">Your Referral Code</p>
              <div className="flex items-center gap-2">
                <div className="flex-1 bg-slate-50 dark:bg-slate-800 rounded-xl px-4 py-3 font-mono-price text-lg font-bold text-slate-900 dark:text-white tracking-wider">
                  {teamInfo.referral_code}
                </div>
                <button data-testid="copy-referral" onClick={copyCode}
                  className="h-12 px-4 rounded-xl bg-[#2563EB] dark:bg-[#3B82F6] text-white active:scale-95 transition-all flex items-center gap-1.5">
                  {copied ? <Check size={18} /> : <Copy size={18} />}
                  <span className="text-xs font-medium">{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 text-center">
                <Users size={24} className="text-violet-500 mx-auto mb-2" weight="duotone" />
                <p className="text-2xl font-black text-slate-900 dark:text-white font-mono-price">{teamInfo.total_referrals}</p>
                <p className="text-xs text-slate-400 mt-1">Total Referrals</p>
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 text-center">
                <span className="text-2xl">$</span>
                <p className="text-2xl font-black text-[#34C759] font-mono-price inline">{teamInfo.total_earnings.toFixed(2)}</p>
                <p className="text-xs text-slate-400 mt-1">Total Earnings</p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
