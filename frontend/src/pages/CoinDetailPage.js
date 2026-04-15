import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, TrendUp, TrendDown, Star, ArrowsLeftRight } from "@phosphor-icons/react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area } from "recharts";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

function formatPrice(price) {
  if (!price) return "0.00";
  if (price >= 1) return price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (price >= 0.01) return price.toFixed(4);
  return price.toFixed(8);
}

function formatLargeNumber(num) {
  if (!num) return "—";
  if (num >= 1e12) return `$${(num / 1e12).toFixed(2)}T`;
  if (num >= 1e9) return `$${(num / 1e9).toFixed(2)}B`;
  if (num >= 1e6) return `$${(num / 1e6).toFixed(2)}M`;
  return `$${num.toLocaleString()}`;
}

const TIME_RANGES = [
  { label: "1D", days: 1 },
  { label: "7D", days: 7 },
  { label: "30D", days: 30 },
  { label: "90D", days: 90 },
  { label: "1Y", days: 365 },
];

export default function CoinDetailPage() {
  const { coinId } = useParams();
  const navigate = useNavigate();
  const [coin, setCoin] = useState(null);
  const [chartData, setChartData] = useState([]);
  const [timeRange, setTimeRange] = useState(7);
  const [loading, setLoading] = useState(true);
  const [chartLoading, setChartLoading] = useState(true);

  const fetchCoin = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/crypto/coin/${coinId}`);
      setCoin(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [coinId]);

  const fetchChart = useCallback(async () => {
    setChartLoading(true);
    try {
      const { data } = await axios.get(`${API}/crypto/history/${coinId}`, { params: { days: timeRange } });
      const formatted = (data.prices || []).map((p) => ({
        time: new Date(p.time).toLocaleDateString([], { month: "short", day: "numeric", ...(timeRange <= 2 ? { hour: "2-digit", minute: "2-digit" } : {}) }),
        price: p.price,
        rawTime: p.time,
      }));
      setChartData(formatted);
    } catch (e) { console.error(e); }
    finally { setChartLoading(false); }
  }, [coinId, timeRange]);

  useEffect(() => { fetchCoin(); }, [fetchCoin]);
  useEffect(() => { fetchChart(); }, [fetchChart]);

  const isPositive = coin ? (coin.price_change_24h || 0) >= 0 : false;
  const chartColor = isPositive ? "#34C759" : "#FF3B30";

  if (loading) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#0B0F19] flex items-center justify-center">
        <div className="w-10 h-10 border-3 border-[#2563EB] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div data-testid="coin-detail-page" className="min-h-screen bg-white dark:bg-[#0B0F19] pb-6">
      {/* Header */}
      <div className="sticky top-0 z-50 backdrop-blur-xl bg-white/80 dark:bg-[#0B0F19]/80 border-b border-slate-200/50 dark:border-slate-800/50 px-4 py-3">
        <div className="flex items-center justify-between max-w-4xl mx-auto">
          <div className="flex items-center gap-3">
            <button data-testid="coin-back" onClick={() => navigate(-1)} className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
              <ArrowLeft size={20} className="text-slate-600 dark:text-slate-400" />
            </button>
            {coin && (
              <div className="flex items-center gap-2">
                <img src={coin.image} alt={coin.symbol} className="w-7 h-7 rounded-full"
                  onError={(e) => { e.target.src = `https://ui-avatars.com/api/?name=${coin.symbol}&background=2563EB&color=fff&size=28`; }} />
                <span className="text-base font-bold text-slate-900 dark:text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>
                  {coin.symbol}/USD
                </span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button data-testid="coin-favorite" className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
              <Star size={20} className="text-slate-400" />
            </button>
            <button data-testid="coin-trade" onClick={() => navigate(`/trade?pair=${coin?.symbol?.toLowerCase()}_usdt`)}
              className="px-4 py-2 rounded-xl bg-[#2563EB] dark:bg-[#3B82F6] text-white text-xs font-semibold flex items-center gap-1 hover:opacity-90 active:scale-95 transition-all">
              <ArrowsLeftRight size={14} /> Trade
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 space-y-6 pt-4">
        {/* Price Header */}
        {coin && (
          <div data-testid="coin-price-header">
            <p className="font-mono-price text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              ${formatPrice(coin.current_price)}
            </p>
            <p className={`font-mono-price text-sm font-medium mt-1 flex items-center gap-1 ${isPositive ? "text-[#34C759]" : "text-[#FF3B30]"}`}>
              {isPositive ? <TrendUp size={14} /> : <TrendDown size={14} />}
              {isPositive ? "+" : ""}{(coin.price_change_24h || 0).toFixed(2)}% (24h)
            </p>
          </div>
        )}

        {/* Chart */}
        <div data-testid="price-chart" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-4">
          {/* Time Range Tabs */}
          <div className="flex gap-1 mb-4">
            {TIME_RANGES.map((tr) => (
              <button key={tr.days} data-testid={`chart-range-${tr.label.toLowerCase()}`}
                onClick={() => setTimeRange(tr.days)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all active:scale-95 ${
                  timeRange === tr.days
                    ? "bg-[#2563EB] dark:bg-[#3B82F6] text-white"
                    : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}>
                {tr.label}
              </button>
            ))}
          </div>

          {chartLoading ? (
            <div className="h-[280px] flex items-center justify-center">
              <div className="w-8 h-8 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="priceGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartColor} stopOpacity={0.2} />
                    <stop offset="95%" stopColor={chartColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="time" tick={{ fontSize: 10, fill: "#94A3B8" }} tickLine={false} axisLine={false}
                  interval={Math.max(0, Math.floor(chartData.length / 6))} />
                <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10, fill: "#94A3B8" }} tickLine={false} axisLine={false}
                  tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(2)} width={55} />
                <Tooltip
                  contentStyle={{ background: "#1E293B", border: "1px solid #334155", borderRadius: 12, fontSize: 12 }}
                  labelStyle={{ color: "#94A3B8" }}
                  formatter={(value) => [`$${formatPrice(value)}`, "Price"]}
                />
                <Area type="monotone" dataKey="price" stroke={chartColor} strokeWidth={2} fill="url(#priceGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Market Stats */}
        {coin && (
          <div data-testid="coin-stats" className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {[
              { label: "Market Cap", value: formatLargeNumber(coin.market_cap) },
              { label: "24h Volume", value: formatLargeNumber(coin.total_volume) },
              { label: "24h High", value: `$${formatPrice(coin.high_24h)}` },
              { label: "24h Low", value: `$${formatPrice(coin.low_24h)}` },
              { label: "All-Time High", value: coin.ath ? `$${formatPrice(coin.ath)}` : "—" },
              { label: "All-Time Low", value: coin.atl ? `$${formatPrice(coin.atl)}` : "—" },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#1E293B]/60 p-3">
                <p className="text-[10px] uppercase tracking-[0.1em] text-slate-400 dark:text-slate-500 font-medium">{stat.label}</p>
                <p className="font-mono-price text-sm font-semibold text-slate-900 dark:text-white mt-1">{stat.value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Description */}
        {coin?.description && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2" style={{ fontFamily: 'Chivo, sans-serif' }}>About {coin.name}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{coin.description.replace(/<[^>]*>/g, '')}</p>
          </div>
        )}
      </div>
    </div>
  );
}
