import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import TopNav from "@/components/TopNav";
import BottomNav from "@/components/BottomNav";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { TrendUp, TrendDown, ArrowDown, ArrowUp, Spinner, ClockCountdown } from "@phosphor-icons/react";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const PAIRS = ["BTC_USDT", "ETH_USDT", "BNB_USDT", "SOL_USDT", "DOGE_USDT", "XRP_USDT"];

function formatPrice(price) {
  if (!price) return "0.00";
  if (price >= 1) return price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return price.toFixed(6);
}

function OrderBookRow({ price, amount, total, maxTotal, side }) {
  const pct = maxTotal > 0 ? (total / maxTotal) * 100 : 0;
  const bgColor = side === "ask" ? "bg-red-500/10" : "bg-green-500/10";
  const textColor = side === "ask" ? "text-[#FF3B30]" : "text-[#34C759]";
  return (
    <div className="relative grid grid-cols-3 text-xs py-1 px-2 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
      <div className="absolute inset-0 right-0 z-0" style={{ width: `${pct}%` }}>
        <div className={`h-full ${bgColor}`} />
      </div>
      <span className={`font-mono-price z-10 ${textColor}`}>{formatPrice(price)}</span>
      <span className="font-mono-price text-slate-500 dark:text-slate-400 text-right z-10">{amount.toFixed(4)}</span>
      <span className="font-mono-price text-slate-400 dark:text-slate-500 text-right z-10">{total.toFixed(4)}</span>
    </div>
  );
}

export default function TradePage() {
  const [searchParams] = useSearchParams();
  const initialPair = searchParams.get("pair")?.toUpperCase() || "BTC_USDT";
  const [selectedPair, setSelectedPair] = useState(PAIRS.includes(initialPair) ? initialPair : "BTC_USDT");
  const [orderbook, setOrderbook] = useState({ asks: [], bids: [], mid_price: 0 });
  const [orderType, setOrderType] = useState("limit");
  const [side, setSide] = useState("buy");
  const [price, setPrice] = useState("");
  const [amount, setAmount] = useState("");
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [obLoading, setObLoading] = useState(true);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const fetchOrderbook = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/orderbook/${selectedPair}`);
      setOrderbook(data);
      setPrice((prev) => prev || (data.mid_price ? String(data.mid_price) : ""));
    } catch (e) { console.error(e); }
    finally { setObLoading(false); }
  }, [selectedPair]);

  const fetchOrders = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/orders`, { withCredentials: true });
      setOrders(data.orders || []);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    setObLoading(true);
    fetchOrderbook();
    fetchOrders();
    const interval = setInterval(fetchOrderbook, 5000);
    return () => clearInterval(interval);
  }, [fetchOrderbook, fetchOrders]);

  const placeOrder = async () => {
    if (!amount || parseFloat(amount) <= 0) { setError("Enter a valid amount"); return; }
    if (orderType === "limit" && (!price || parseFloat(price) <= 0)) { setError("Enter a valid price"); return; }
    setError(""); setResult(null); setLoading(true);
    try {
      const { data } = await axios.post(`${API}/orders/place`, {
        pair: selectedPair, side, order_type: orderType,
        price: orderType === "limit" ? parseFloat(price) : null,
        amount: parseFloat(amount),
      }, { withCredentials: true });
      setResult(data.message);
      setAmount("");
      fetchOrders();
    } catch (e) {
      setError(e.response?.data?.detail || "Order failed");
    } finally { setLoading(false); }
  };

  const midPrice = orderbook.mid_price;
  const askMax = orderbook.asks.length > 0 ? orderbook.asks[orderbook.asks.length - 1].total : 1;
  const bidMax = orderbook.bids.length > 0 ? orderbook.bids[orderbook.bids.length - 1].total : 1;
  const total = orderType === "limit" && price && amount ? (parseFloat(price) * parseFloat(amount)).toFixed(2) : "0.00";

  return (
    <div data-testid="trade-page" className="min-h-screen bg-white dark:bg-[#0B0F19] pb-20">
      <TopNav />
      <div className="max-w-6xl mx-auto px-4 pt-4">
        {/* Pair Selector */}
        <div className="flex items-center gap-2 mb-4 overflow-x-auto scrollbar-hide pb-1">
          {PAIRS.map((pair) => (
            <button key={pair} data-testid={`pair-${pair.toLowerCase()}`}
              onClick={() => { setSelectedPair(pair); setPrice(""); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all active:scale-95 ${
                selectedPair === pair
                  ? "bg-[#2563EB] dark:bg-[#3B82F6] text-white"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}>
              {pair.replace("_", "/")}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Order Book */}
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] overflow-hidden">
            <div className="px-3 py-2.5 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider" style={{ fontFamily: 'Chivo, sans-serif' }}>
                Order Book
              </h3>
            </div>
            <div className="grid grid-cols-3 text-[10px] uppercase tracking-wider text-slate-400 px-2 py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span>Price</span><span className="text-right">Amount</span><span className="text-right">Total</span>
            </div>

            {obLoading ? (
              <div className="h-[400px] flex items-center justify-center">
                <div className="w-6 h-6 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin" />
              </div>
            ) : (
              <>
                {/* Asks (reversed so lowest ask is at bottom) */}
                <div className="max-h-[180px] overflow-y-auto scrollbar-hide flex flex-col-reverse">
                  {orderbook.asks.map((ask, i) => (
                    <OrderBookRow key={`a${i}`} price={ask.price} amount={ask.amount} total={ask.total} maxTotal={askMax} side="ask" />
                  ))}
                </div>

                {/* Mid Price */}
                <div data-testid="mid-price" className="px-3 py-2 border-y border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
                  <span className="font-mono-price text-base font-bold text-slate-900 dark:text-white">
                    ${formatPrice(midPrice)}
                  </span>
                </div>

                {/* Bids */}
                <div className="max-h-[180px] overflow-y-auto scrollbar-hide">
                  {orderbook.bids.map((bid, i) => (
                    <OrderBookRow key={`b${i}`} price={bid.price} amount={bid.amount} total={bid.total} maxTotal={bidMax} side="bid" />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Trade Form */}
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-4 space-y-4">
            {/* Buy/Sell Toggle */}
            <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl p-1">
              <button data-testid="side-buy" onClick={() => setSide("buy")}
                className={`py-2.5 rounded-lg text-sm font-semibold transition-all active:scale-95 ${
                  side === "buy" ? "bg-[#34C759] text-white shadow-sm" : "text-slate-500 dark:text-slate-400"
                }`}>
                Buy
              </button>
              <button data-testid="side-sell" onClick={() => setSide("sell")}
                className={`py-2.5 rounded-lg text-sm font-semibold transition-all active:scale-95 ${
                  side === "sell" ? "bg-[#FF3B30] text-white shadow-sm" : "text-slate-500 dark:text-slate-400"
                }`}>
                Sell
              </button>
            </div>

            {/* Order Type */}
            <div className="flex gap-2">
              {["limit", "market"].map((t) => (
                <button key={t} data-testid={`type-${t}`} onClick={() => setOrderType(t)}
                  className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all active:scale-95 ${
                    orderType === t
                      ? "bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white"
                      : "text-slate-500 dark:text-slate-400"
                  }`}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>

            {/* Price (limit only) */}
            {orderType === "limit" && (
              <div>
                <label className="text-[10px] uppercase tracking-[0.1em] text-slate-400 font-medium mb-1.5 block">Price (USDT)</label>
                <Input data-testid="order-price" type="number" value={price} onChange={(e) => setPrice(e.target.value)}
                  placeholder="0.00" className="h-11 font-mono-price rounded-xl bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700" />
              </div>
            )}

            {/* Amount */}
            <div>
              <label className="text-[10px] uppercase tracking-[0.1em] text-slate-400 font-medium mb-1.5 block">
                Amount ({selectedPair.split("_")[0]})
              </label>
              <Input data-testid="order-amount" type="number" value={amount} onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00" className="h-11 font-mono-price rounded-xl bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700" />
            </div>

            {/* Quick Amount Buttons */}
            <div className="flex gap-1.5">
              {["25%", "50%", "75%", "100%"].map((pct) => (
                <button key={pct} onClick={() => setAmount(pct === "100%" ? "1" : (parseFloat(pct) / 100).toFixed(2))}
                  className="flex-1 py-1.5 rounded-lg text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 transition-all">
                  {pct}
                </button>
              ))}
            </div>

            {/* Total */}
            {orderType === "limit" && (
              <div className="flex justify-between text-xs text-slate-400 py-1">
                <span>Total</span>
                <span className="font-mono-price">{total} USDT</span>
              </div>
            )}

            {error && <p data-testid="order-error" className="text-xs text-red-500 bg-red-50 dark:bg-red-900/20 p-2.5 rounded-xl">{error}</p>}
            {result && <p data-testid="order-success" className="text-xs text-green-600 bg-green-50 dark:bg-green-900/20 p-2.5 rounded-xl">{result}</p>}

            <button data-testid="place-order-btn" onClick={placeOrder} disabled={loading}
              className={`w-full h-12 rounded-xl font-semibold text-sm text-white flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-50 ${
                side === "buy" ? "bg-[#34C759] hover:bg-[#2db84d]" : "bg-[#FF3B30] hover:bg-[#e63329]"
              }`}>
              {loading && <Spinner size={16} className="animate-spin" />}
              {side === "buy" ? <ArrowDown size={16} /> : <ArrowUp size={16} />}
              {side === "buy" ? "Buy" : "Sell"} {selectedPair.split("_")[0]}
            </button>
          </div>

          {/* Open Orders & History */}
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] overflow-hidden">
            <Tabs defaultValue="open">
              <TabsList className="bg-transparent p-0 h-auto border-b border-slate-100 dark:border-slate-800 rounded-none w-full justify-start">
                <TabsTrigger value="open" data-testid="tab-open-orders"
                  className="rounded-none border-b-2 border-transparent data-[state=active]:border-[#2563EB] data-[state=active]:bg-transparent data-[state=active]:shadow-none px-4 pb-2.5 pt-2.5 text-xs font-medium">
                  Open Orders
                </TabsTrigger>
                <TabsTrigger value="history" data-testid="tab-order-history"
                  className="rounded-none border-b-2 border-transparent data-[state=active]:border-[#2563EB] data-[state=active]:bg-transparent data-[state=active]:shadow-none px-4 pb-2.5 pt-2.5 text-xs font-medium">
                  History
                </TabsTrigger>
              </TabsList>

              <TabsContent value="open" className="p-0 mt-0">
                <div className="max-h-[400px] overflow-y-auto scrollbar-hide">
                  {orders.filter((o) => o.status === "open").length === 0 ? (
                    <div className="py-12 text-center">
                      <ClockCountdown size={28} className="text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                      <p className="text-xs text-slate-400">No open orders</p>
                    </div>
                  ) : (
                    orders.filter((o) => o.status === "open").map((order, i) => (
                      <div key={i} data-testid={`open-order-${i}`} className="px-3 py-2.5 border-b border-slate-50 dark:border-slate-800/50 text-xs">
                        <div className="flex justify-between">
                          <span className={`font-medium ${order.side === "buy" ? "text-[#34C759]" : "text-[#FF3B30]"}`}>
                            {order.side.toUpperCase()} {order.pair.replace("_", "/")}
                          </span>
                          <span className="text-slate-400 capitalize">{order.order_type}</span>
                        </div>
                        <div className="flex justify-between mt-1 text-slate-400">
                          <span>Amount: <span className="font-mono-price text-slate-600 dark:text-slate-300">{order.amount}</span></span>
                          {order.price && <span>@ <span className="font-mono-price text-slate-600 dark:text-slate-300">${formatPrice(order.price)}</span></span>}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </TabsContent>

              <TabsContent value="history" className="p-0 mt-0">
                <div className="max-h-[400px] overflow-y-auto scrollbar-hide">
                  {orders.filter((o) => o.status === "filled").length === 0 ? (
                    <div className="py-12 text-center">
                      <ClockCountdown size={28} className="text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                      <p className="text-xs text-slate-400">No trade history</p>
                    </div>
                  ) : (
                    orders.filter((o) => o.status === "filled").map((order, i) => (
                      <div key={i} data-testid={`filled-order-${i}`} className="px-3 py-2.5 border-b border-slate-50 dark:border-slate-800/50 text-xs">
                        <div className="flex justify-between">
                          <span className={`font-medium ${order.side === "buy" ? "text-[#34C759]" : "text-[#FF3B30]"}`}>
                            {order.side.toUpperCase()} {order.pair.replace("_", "/")}
                          </span>
                          <span className="text-slate-400">{order.filled_at ? new Date(order.filled_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : ""}</span>
                        </div>
                        <div className="flex justify-between mt-1 text-slate-400">
                          <span>Amount: <span className="font-mono-price text-slate-600 dark:text-slate-300">{order.amount}</span></span>
                          <span className="capitalize">{order.order_type}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
