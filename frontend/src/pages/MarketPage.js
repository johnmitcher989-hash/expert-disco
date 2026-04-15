import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import TopNav from "@/components/TopNav";
import BottomNav from "@/components/BottomNav";
import { MagnifyingGlass, TrendUp, TrendDown } from "@phosphor-icons/react";
import { Input } from "@/components/ui/input";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

function formatPrice(price) {
  if (!price) return "0.00";
  if (price >= 1) return price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (price >= 0.01) return price.toFixed(4);
  return price.toFixed(8);
}

export default function MarketPage() {
  const navigate = useNavigate();
  const [coins, setCoins] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchPrices = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/crypto/prices`);
      setCoins(data.coins || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPrices();
    const interval = setInterval(fetchPrices, 30000);
    return () => clearInterval(interval);
  }, [fetchPrices]);

  const filtered = coins.filter(
    (c) => c.name.toLowerCase().includes(search.toLowerCase()) || c.symbol.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div data-testid="market-page" className="min-h-screen bg-white dark:bg-[#0B0F19] pb-20">
      <TopNav />
      <div className="max-w-4xl mx-auto px-4 pt-4">
        <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight mb-4" style={{ fontFamily: 'Chivo, sans-serif' }}>
          Market Overview
        </h1>

        <div className="relative mb-4">
          <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <Input
            data-testid="market-search"
            placeholder="Search coins..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-10 rounded-xl bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
          />
        </div>

        {/* Table Header */}
        <div className="grid grid-cols-12 gap-2 px-4 py-2 text-xs uppercase tracking-[0.1em] text-slate-400 dark:text-slate-500 font-medium border-b border-slate-200 dark:border-slate-800">
          <div className="col-span-5">Coin</div>
          <div className="col-span-3 text-right">Price</div>
          <div className="col-span-2 text-right">24h</div>
          <div className="col-span-2 text-right">Volume</div>
        </div>

        {loading ? (
          Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-14 border-b border-slate-100 dark:border-slate-800 animate-pulse bg-slate-50 dark:bg-slate-800/50" />
          ))
        ) : (
          filtered.map((coin) => {
            const isPositive = coin.price_change_percentage_24h >= 0;
            return (
              <div
                key={coin.id}
                data-testid={`market-row-${coin.symbol.toLowerCase()}`}
                className="grid grid-cols-12 gap-2 px-4 py-3 border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                onClick={() => navigate(`/coin/${coin.id}`)}
              >
                <div className="col-span-5 flex items-center gap-2">
                  <img src={coin.image} alt={coin.symbol} className="w-7 h-7 rounded-full" onError={(e) => { e.target.src = `https://ui-avatars.com/api/?name=${coin.symbol}&background=2563EB&color=fff&size=28`; }} />
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{coin.symbol}</p>
                    <p className="text-[10px] text-slate-400">{coin.name}</p>
                  </div>
                </div>
                <div className="col-span-3 flex items-center justify-end">
                  <span className="font-mono-price text-sm text-slate-900 dark:text-slate-100">${formatPrice(coin.current_price)}</span>
                </div>
                <div className="col-span-2 flex items-center justify-end">
                  <span className={`font-mono-price text-xs font-medium flex items-center gap-0.5 ${isPositive ? "text-[#34C759]" : "text-[#FF3B30]"}`}>
                    {isPositive ? <TrendUp size={10} /> : <TrendDown size={10} />}
                    {isPositive ? "+" : ""}{coin.price_change_percentage_24h?.toFixed(2)}%
                  </span>
                </div>
                <div className="col-span-2 flex items-center justify-end">
                  <span className="font-mono-price text-xs text-slate-400">
                    {coin.total_volume ? `$${(coin.total_volume / 1e9).toFixed(1)}B` : "-"}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
      <BottomNav />
    </div>
  );
}
