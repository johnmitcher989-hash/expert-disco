import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Star, TrendUp, TrendDown, Users } from "@phosphor-icons/react";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function FollowPage() {
  const navigate = useNavigate();
  const [traders, setTraders] = useState([]);
  const [following, setFollowing] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      try {
        const [tRes, fRes] = await Promise.all([
          axios.get(`${API}/traders`, { withCredentials: true }),
          axios.get(`${API}/following`, { withCredentials: true }),
        ]);
        setTraders(tRes.data.traders || []);
        setFollowing(fRes.data.following || []);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    fetch();
  }, []);

  const toggleFollow = async (traderId) => {
    const isFollowing = following.includes(traderId);
    try {
      if (isFollowing) {
        await axios.post(`${API}/unfollow`, { trader_id: traderId }, { withCredentials: true });
        setFollowing((prev) => prev.filter((id) => id !== traderId));
      } else {
        await axios.post(`${API}/follow`, { trader_id: traderId }, { withCredentials: true });
        setFollowing((prev) => [...prev, traderId]);
      }
    } catch (e) { console.error(e); }
  };

  return (
    <div data-testid="follow-page" className="min-h-screen bg-white dark:bg-[#0B0F19]">
      <div className="sticky top-0 z-50 backdrop-blur-xl bg-white/80 dark:bg-[#0B0F19]/80 border-b border-slate-200/50 dark:border-slate-800/50 px-4 py-3 flex items-center gap-3">
        <button data-testid="follow-back" onClick={() => navigate("/")} className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
          <ArrowLeft size={20} className="text-slate-600 dark:text-slate-400" />
        </button>
        <h1 className="text-base font-bold text-slate-900 dark:text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>Follow Traders</h1>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-3">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ))
        ) : (
          traders.map((trader) => {
            const isFollowing = following.includes(trader.id);
            const isPositive = trader.pnl_30d >= 0;
            return (
              <div key={trader.id} data-testid={`trader-${trader.id}`}
                className="flex items-center gap-4 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B]">
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#2563EB] to-[#7c3aed] flex items-center justify-center text-white font-bold text-sm shrink-0">
                  {trader.avatar}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{trader.name}</p>
                  <div className="flex items-center gap-3 mt-1">
                    <span className={`font-mono-price text-xs font-medium flex items-center gap-0.5 ${isPositive ? "text-[#34C759]" : "text-[#FF3B30]"}`}>
                      {isPositive ? <TrendUp size={10} /> : <TrendDown size={10} />}
                      {isPositive ? "+" : ""}{trader.pnl_30d}% (30d)
                    </span>
                    <span className="text-xs text-slate-400">Win {trader.win_rate}%</span>
                    <span className="text-xs text-slate-400 flex items-center gap-0.5">
                      <Users size={10} /> {trader.followers}
                    </span>
                  </div>
                </div>
                <button data-testid={`follow-btn-${trader.id}`} onClick={() => toggleFollow(trader.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all active:scale-95 ${
                    isFollowing
                      ? "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                      : "bg-[#2563EB] dark:bg-[#3B82F6] text-white"
                  }`}>
                  {isFollowing ? (
                    <span className="flex items-center gap-1"><Star size={12} weight="fill" /> Following</span>
                  ) : "Follow"}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
