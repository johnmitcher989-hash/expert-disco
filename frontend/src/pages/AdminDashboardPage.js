import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ArrowLeft, ShieldCheck, TrendUp, Clock, WarningCircle, ArrowDown, Eye } from "@phosphor-icons/react";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const STATUS_COLORS = {
  pending: "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400",
  confirming: "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400",
  confirmed: "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400",
  failed: "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400",
};

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [deposits, setDeposits] = useState([]);
  const [suspicious, setSuspicious] = useState([]);
  const [webhooks, setWebhooks] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    try {
      const [sRes, dRes, susRes, wRes] = await Promise.all([
        axios.get(`${API}/admin/deposits/stats`, { withCredentials: true }),
        axios.get(`${API}/admin/deposits`, { withCredentials: true }),
        axios.get(`${API}/admin/deposits/suspicious`, { withCredentials: true }),
        axios.get(`${API}/admin/webhooks`, { withCredentials: true }),
      ]);
      setStats(sRes.data);
      setDeposits(dRes.data.deposits || []);
      setSuspicious(susRes.data.suspicious || []);
      setWebhooks(wRes.data.webhooks || []);
    } catch (e) {
      console.error("Admin fetch error:", e);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (user?.role !== "admin") { navigate("/"); return; }
    fetchAll();
    const interval = setInterval(fetchAll, 10000);
    return () => clearInterval(interval);
  }, [user, navigate, fetchAll]);

  if (user?.role !== "admin") return null;

  return (
    <div data-testid="admin-dashboard" className="min-h-screen bg-white dark:bg-[#0B0F19]">
      {/* Header */}
      <div className="sticky top-0 z-50 backdrop-blur-xl bg-white/80 dark:bg-[#0B0F19]/80 border-b border-slate-200/50 dark:border-slate-800/50 px-4 py-3 flex items-center gap-3">
        <button data-testid="admin-back" onClick={() => navigate("/")} className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
          <ArrowLeft size={20} className="text-slate-600 dark:text-slate-400" />
        </button>
        <ShieldCheck size={20} className="text-[#2563EB]" weight="fill" />
        <h1 className="text-base font-bold text-slate-900 dark:text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>Admin Dashboard</h1>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* Stats Cards */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[1,2,3,4].map((i) => <div key={i} className="h-24 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />)}
          </div>
        ) : stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div data-testid="stat-confirmed" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-4">
              <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mb-2">
                <TrendUp size={16} className="text-green-600" />
              </div>
              <p className="font-mono-price text-xl font-black text-slate-900 dark:text-white">{stats.total_confirmed}</p>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider">Confirmed Deposits</p>
            </div>
            <div data-testid="stat-pending" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-4">
              <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center mb-2">
                <Clock size={16} className="text-amber-600" />
              </div>
              <p className="font-mono-price text-xl font-black text-slate-900 dark:text-white">{stats.pending}</p>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider">Pending</p>
            </div>
            <div data-testid="stat-failed" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-4">
              <div className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mb-2">
                <WarningCircle size={16} className="text-red-600" />
              </div>
              <p className="font-mono-price text-xl font-black text-slate-900 dark:text-white">{stats.failed}</p>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider">Failed</p>
            </div>
            <div data-testid="stat-suspicious" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-4">
              <div className="w-8 h-8 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center mb-2">
                <Eye size={16} className="text-purple-600" />
              </div>
              <p className="font-mono-price text-xl font-black text-slate-900 dark:text-white">{suspicious.length}</p>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider">Flagged</p>
            </div>
          </div>
        )}

        {/* Volume by Currency */}
        {stats?.by_currency && Object.keys(stats.by_currency).length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {Object.entries(stats.by_currency).map(([currency, info]) => (
              <div key={currency} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#1E293B]/60 p-3">
                <p className="text-xs font-bold text-slate-900 dark:text-white">{currency}</p>
                <p className="font-mono-price text-sm text-[#34C759] mt-1">{info.total.toFixed(4)}</p>
                <p className="text-[10px] text-slate-400">{info.count} deposits</p>
              </div>
            ))}
          </div>
        )}

        {/* Tabs */}
        <Tabs defaultValue="deposits">
          <TabsList className="bg-transparent p-0 h-auto border-b border-slate-200 dark:border-slate-800 rounded-none w-full justify-start gap-0">
            <TabsTrigger value="deposits" data-testid="admin-tab-deposits"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-[#2563EB] data-[state=active]:bg-transparent data-[state=active]:shadow-none px-4 pb-2.5 text-sm font-medium">
              All Deposits ({deposits.length})
            </TabsTrigger>
            <TabsTrigger value="suspicious" data-testid="admin-tab-suspicious"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-[#2563EB] data-[state=active]:bg-transparent data-[state=active]:shadow-none px-4 pb-2.5 text-sm font-medium">
              Suspicious ({suspicious.length})
            </TabsTrigger>
            <TabsTrigger value="webhooks" data-testid="admin-tab-webhooks"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-[#2563EB] data-[state=active]:bg-transparent data-[state=active]:shadow-none px-4 pb-2.5 text-sm font-medium">
              Webhooks ({webhooks.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="deposits">
            <div className="mt-4 space-y-2">
              {deposits.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-8">No deposits recorded yet</p>
              ) : deposits.map((tx, i) => (
                <div key={i} data-testid={`admin-deposit-${i}`}
                  className="grid grid-cols-12 gap-2 items-center px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] text-xs">
                  <div className="col-span-3">
                    <p className="font-medium text-slate-900 dark:text-white">{tx.user_email}</p>
                    <p className="text-slate-400">{tx.user_name}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="font-mono-price text-slate-900 dark:text-white">{tx.amount} {tx.currency}</p>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-500">{tx.network}</span>
                  </div>
                  <div className="col-span-2">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${STATUS_COLORS[tx.status] || ""}`}>
                      {tx.status}
                    </span>
                  </div>
                  <div className="col-span-3 text-right">
                    <p className="font-mono-price text-slate-400 truncate" title={tx.tx_hash}>
                      {tx.tx_hash ? `${tx.tx_hash.slice(0, 10)}...` : "—"}
                    </p>
                    <p className="text-slate-400">
                      {tx.timestamp ? new Date(tx.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="suspicious">
            <div className="mt-4 space-y-2">
              {suspicious.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-8">No suspicious transactions</p>
              ) : suspicious.map((tx, i) => (
                <div key={i} data-testid={`admin-suspicious-${i}`}
                  className="px-4 py-3 rounded-xl border border-red-200 dark:border-red-900/30 bg-red-50 dark:bg-red-900/10">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        {tx.amount} {tx.currency} on {tx.network}
                      </p>
                      <p className="text-xs text-slate-500">{tx.user_email} | {tx.source}</p>
                    </div>
                    <span className="px-2 py-1 rounded-lg bg-red-100 dark:bg-red-900/30 text-red-600 text-[10px] font-medium uppercase">
                      {tx.flag_reason}
                    </span>
                  </div>
                  <p className="font-mono-price text-[10px] text-slate-400 mt-1 truncate">{tx.tx_hash}</p>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="webhooks">
            <div className="mt-4 space-y-2">
              {webhooks.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-8">No webhook events received</p>
              ) : webhooks.map((wh, i) => (
                <div key={i} data-testid={`admin-webhook-${i}`}
                  className="px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] text-xs">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-medium">
                      {wh.provider}
                    </span>
                    <span className="text-slate-400">
                      {wh.received_at ? new Date(wh.received_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ""}
                    </span>
                  </div>
                  {wh.event_type && <p className="text-slate-500 mt-1">{wh.event_type}</p>}
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
