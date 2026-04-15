import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ChartBar, Lock, TrendUp } from "@phosphor-icons/react";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function FinancePage() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get(`${API}/finance/products`, { withCredentials: true })
      .then(({ data }) => setProducts(data.products || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const getTypeColor = (type) => {
    const map = {
      savings: "bg-green-100 dark:bg-green-900/30 text-green-600",
      staking: "bg-blue-100 dark:bg-blue-900/30 text-blue-600",
      fixed: "bg-amber-100 dark:bg-amber-900/30 text-amber-600",
      launchpool: "bg-purple-100 dark:bg-purple-900/30 text-purple-600",
    };
    return map[type] || "bg-slate-100 text-slate-500";
  };

  return (
    <div data-testid="finance-page" className="min-h-screen bg-white dark:bg-[#0B0F19]">
      <div className="sticky top-0 z-50 backdrop-blur-xl bg-white/80 dark:bg-[#0B0F19]/80 border-b border-slate-200/50 dark:border-slate-800/50 px-4 py-3 flex items-center gap-3">
        <button data-testid="finance-back" onClick={() => navigate("/")} className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
          <ArrowLeft size={20} className="text-slate-600 dark:text-slate-400" />
        </button>
        <h1 className="text-base font-bold text-slate-900 dark:text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>Finance Products</h1>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-3">
        {/* Summary */}
        <div className="bg-gradient-to-br from-orange-500 to-amber-500 rounded-2xl p-5 text-white mb-4">
          <ChartBar size={32} className="mb-2 opacity-80" weight="duotone" />
          <p className="text-xs uppercase tracking-wider opacity-70">Earn Passive Income</p>
          <p className="text-sm mt-1 opacity-90">Stake, save, and grow your crypto portfolio</p>
        </div>

        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ))
        ) : (
          products.map((product) => (
            <div key={product.id} data-testid={`product-${product.id}`}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium uppercase ${getTypeColor(product.type)}`}>
                      {product.type}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{product.name}</h3>
                  <div className="flex items-center gap-3 mt-2">
                    <span className="text-xs text-slate-400 flex items-center gap-1">
                      <Lock size={10} /> {product.lock_period}
                    </span>
                    <span className="text-xs text-slate-400">
                      Min: {product.min_amount} {product.currency}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono-price text-xl font-black text-[#34C759] flex items-center gap-1">
                    <TrendUp size={14} /> {product.apy}%
                  </p>
                  <p className="text-[10px] text-slate-400 uppercase tracking-wider">Est. APY</p>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
