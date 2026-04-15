import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Star, Fire, TrendUp, TrendDown, Plus } from "@phosphor-icons/react";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

function formatPrice(price) {
  if (price === 0 || price === undefined) return "0.00";
  if (price >= 1) return price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (price >= 0.01) return price.toFixed(4);
  return price.toFixed(8);
}

function PriceCard({ coin, onClick }) {
  const isPositive = coin.price_change_percentage_24h >= 0;
  return (
    <div
      data-testid={`price-card-${coin.symbol.toLowerCase()}`}
      onClick={onClick}
      className="flex items-center justify-between p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] hover:shadow-md transition-all cursor-pointer"
    >
      <div className="flex items-center gap-3">
        <img
          src={coin.image}
          alt={coin.symbol}
          className="w-8 h-8 rounded-full"
          onError={(e) => { e.target.src = `https://ui-avatars.com/api/?name=${coin.symbol}&background=2563EB&color=fff&size=32`; }}
        />
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{coin.symbol}/USDT</p>
          <p className="text-xs text-slate-400 dark:text-slate-500">{coin.name}</p>
        </div>
      </div>
      <div className="text-right">
        <p className="font-mono-price text-sm font-semibold text-slate-900 dark:text-slate-100">
          {formatPrice(coin.current_price)}
        </p>
        <p className={`font-mono-price text-xs font-medium ${isPositive ? "text-[#34C759]" : "text-[#FF3B30]"}`}>
          {isPositive ? "+" : ""}{coin.price_change_percentage_24h?.toFixed(2)}%
        </p>
      </div>
    </div>
  );
}

export default function MarketTabs() {
  const navigate = useNavigate();
  const [coins, setCoins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState("spot");

  const fetchPrices = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/crypto/prices`);
      setCoins(data.coins || []);
    } catch (e) {
      console.error("Failed to fetch prices", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPrices();
    const interval = setInterval(fetchPrices, 30000);
    return () => clearInterval(interval);
  }, [fetchPrices]);

  const hotCoins = [...coins].sort((a, b) => (b.total_volume || 0) - (a.total_volume || 0));
  const riseCoins = [...coins].filter((c) => c.price_change_percentage_24h > 0).sort((a, b) => b.price_change_percentage_24h - a.price_change_percentage_24h);
  const fallCoins = [...coins].filter((c) => c.price_change_percentage_24h < 0).sort((a, b) => a.price_change_percentage_24h - b.price_change_percentage_24h);

  const renderCoins = (list) => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {loading
        ? Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[72px] rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ))
        : list.length > 0
          ? list.map((coin) => <PriceCard key={coin.id} coin={coin} onClick={() => navigate(`/coin/${coin.id}`)} />)
          : <p className="text-slate-400 text-sm col-span-2 text-center py-8">No coins to display</p>
      }
    </div>
  );

  return (
    <div data-testid="market-tabs" className="px-4">
      <Tabs defaultValue="favorite">
        <TabsList className="bg-transparent p-0 h-auto border-b border-slate-200 dark:border-slate-800 rounded-none w-full justify-start gap-0">
          <TabsTrigger
            value="favorite"
            data-testid="tab-favorite"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-[#2563EB] data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:text-[#2563EB] dark:data-[state=active]:text-[#3B82F6] px-4 pb-2.5 text-sm font-medium"
          >
            <Star size={14} weight="fill" className="mr-1 text-amber-400" /> Favorite
          </TabsTrigger>
          <TabsTrigger
            value="hot"
            data-testid="tab-hot"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-[#2563EB] data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:text-[#2563EB] dark:data-[state=active]:text-[#3B82F6] px-4 pb-2.5 text-sm font-medium"
          >
            <Fire size={14} weight="fill" className="mr-1 text-orange-500" /> Hot
          </TabsTrigger>
          <TabsTrigger
            value="rise"
            data-testid="tab-rise"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-[#2563EB] data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:text-[#2563EB] dark:data-[state=active]:text-[#3B82F6] px-4 pb-2.5 text-sm font-medium"
          >
            <TrendUp size={14} className="mr-1 text-[#34C759]" /> Rise
          </TabsTrigger>
          <TabsTrigger
            value="fall"
            data-testid="tab-fall"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-[#2563EB] data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:text-[#2563EB] dark:data-[state=active]:text-[#3B82F6] px-4 pb-2.5 text-sm font-medium"
          >
            <TrendDown size={14} className="mr-1 text-[#FF3B30]" /> Fall
          </TabsTrigger>
        </TabsList>

        {/* Sub-tabs */}
        <div className="flex items-center gap-2 mt-3 mb-4">
          {["spot", "contract"].map((tab) => (
            <button
              key={tab}
              data-testid={`subtab-${tab}`}
              onClick={() => setSubTab(tab)}
              className={`px-4 py-1 rounded-full text-xs font-medium transition-all active:scale-95 ${
                subTab === tab
                  ? "bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-slate-100"
                  : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
          <button
            data-testid="subtab-add"
            className="px-3 py-1 rounded-full text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all active:scale-95"
          >
            <Plus size={14} weight="bold" className="inline -mt-0.5" /> Add
          </button>
        </div>

        <div className="mb-4">
          <h3 className="text-xs uppercase tracking-[0.1em] text-slate-400 dark:text-slate-500 font-medium mb-3" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Add Popular Coins
          </h3>
        </div>

        <TabsContent value="favorite">{renderCoins(coins)}</TabsContent>
        <TabsContent value="hot">{renderCoins(hotCoins)}</TabsContent>
        <TabsContent value="rise">{renderCoins(riseCoins)}</TabsContent>
        <TabsContent value="fall">{renderCoins(fallCoins)}</TabsContent>
      </Tabs>
    </div>
  );
}
