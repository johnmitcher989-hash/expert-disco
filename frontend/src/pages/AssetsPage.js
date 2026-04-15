import TopNav from "@/components/TopNav";
import BottomNav from "@/components/BottomNav";
import { useAuth } from "@/contexts/AuthContext";
import { Wallet, ArrowUp, ArrowDown } from "@phosphor-icons/react";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function AssetsPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [balances, setBalances] = useState({});
  const [transactions, setTransactions] = useState([]);

  useEffect(() => {
    const fetch = async () => {
      try {
        const [bRes, tRes] = await Promise.all([
          axios.get(`${API}/wallet/balance`, { withCredentials: true }),
          axios.get(`${API}/wallet/transactions`, { withCredentials: true }),
        ]);
        setBalances(bRes.data.balances || {});
        setTransactions(tRes.data.transactions || []);
      } catch { /* ignore */ }
    };
    fetch();
  }, []);

  return (
    <div data-testid="assets-page" className="min-h-screen bg-white dark:bg-[#0B0F19] pb-20">
      <TopNav />
      <div className="max-w-4xl mx-auto px-4 pt-4 space-y-6">
        {/* Balance Card */}
        <div className="bg-gradient-to-br from-[#2563EB] to-[#1d4ed8] dark:from-[#3B82F6] dark:to-[#2563EB] rounded-2xl p-6 text-white">
          <p className="text-xs uppercase tracking-[0.15em] opacity-80 mb-1">Total Balance</p>
          <h2 className="text-3xl font-black tracking-tight font-mono-price" style={{ fontFamily: 'Chivo, sans-serif' }}>
            ${(balances.USDT || 0).toFixed(2)}
          </h2>
          <p className="text-sm opacity-70 mt-1">BTC: {(balances.BTC || 0).toFixed(8)} | ETH: {(balances.ETH || 0).toFixed(4)}</p>

          <div className="flex gap-3 mt-5">
            <button
              data-testid="deposit-button"
              onClick={() => navigate("/recharge")}
              className="flex-1 bg-white/20 backdrop-blur-sm rounded-xl py-2.5 text-sm font-medium flex items-center justify-center gap-1.5 hover:bg-white/30 active:scale-95 transition-all"
            >
              <ArrowDown size={16} /> Deposit
            </button>
            <button
              data-testid="withdraw-button"
              onClick={() => navigate("/withdraw")}
              className="flex-1 bg-white/20 backdrop-blur-sm rounded-xl py-2.5 text-sm font-medium flex items-center justify-center gap-1.5 hover:bg-white/30 active:scale-95 transition-all"
            >
              <ArrowUp size={16} /> Withdraw
            </button>
          </div>
        </div>

        {/* Account Info */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Account
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-slate-500 dark:text-slate-400">Name</span>
              <span className="text-slate-900 dark:text-white font-medium">{user?.name || "User"}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500 dark:text-slate-400">Email</span>
              <span className="text-slate-900 dark:text-white font-medium">{user?.email || "-"}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500 dark:text-slate-400">Role</span>
              <span className="text-slate-900 dark:text-white font-medium capitalize">{user?.role || "user"}</span>
            </div>
          </div>
        </div>

        {/* Transaction History */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Recent Transactions
          </h3>
          {transactions.length === 0 ? (
            <div className="flex flex-col items-center py-8">
              <Wallet size={40} className="text-slate-300 dark:text-slate-600 mb-2" weight="duotone" />
              <p className="text-sm text-slate-400 dark:text-slate-500">No transactions yet</p>
              <p className="text-xs text-slate-400 dark:text-slate-600 mt-1">Deposit funds to start using Clevva</p>
            </div>
          ) : (
            <div className="space-y-2">
              {transactions.slice(0, 10).map((tx, i) => {
                const isIncoming = tx.type === "deposit" || tx.type === "transfer_in";
                return (
                  <div key={i} data-testid={`transaction-${i}`} className="flex items-center justify-between py-2.5 border-b border-slate-50 dark:border-slate-800/50 last:border-0">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${isIncoming ? "bg-green-100 dark:bg-green-900/30 text-green-600" : "bg-red-100 dark:bg-red-900/30 text-red-500"}`}>
                        {isIncoming ? <ArrowDown size={14} weight="bold" /> : <ArrowUp size={14} weight="bold" />}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-white capitalize">{tx.type.replace("_", " ")}</p>
                        <p className="text-[10px] text-slate-400">{tx.timestamp ? new Date(tx.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ""}</p>
                      </div>
                    </div>
                    <span className={`font-mono-price text-sm font-medium ${isIncoming ? "text-[#34C759]" : "text-[#FF3B30]"}`}>
                      {isIncoming ? "+" : "-"}{tx.amount} {tx.currency}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Admin Dashboard Link */}
        {user?.role === "admin" && (
          <button
            data-testid="admin-dashboard-btn"
            onClick={() => navigate("/admin")}
            className="w-full py-3 rounded-xl bg-[#2563EB] dark:bg-[#3B82F6] text-white text-sm font-medium hover:opacity-90 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
          >
            Admin Dashboard
          </button>
        )}

        {/* Logout */}
        <button
          data-testid="logout-button"
          onClick={logout}
          className="w-full py-3 rounded-xl border border-red-200 dark:border-red-900/30 text-red-500 dark:text-red-400 text-sm font-medium hover:bg-red-50 dark:hover:bg-red-900/10 active:scale-[0.98] transition-all"
        >
          Sign Out
        </button>
      </div>
      <BottomNav />
    </div>
  );
}
