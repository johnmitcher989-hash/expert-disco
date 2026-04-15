import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowsClockwise, Spinner } from "@phosphor-icons/react";
import { Input } from "@/components/ui/input";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function TransferPage() {
  const navigate = useNavigate();
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USDT");
  const [toEmail, setToEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [balances, setBalances] = useState({});

  useEffect(() => {
    axios.get(`${API}/wallet/balance`, { withCredentials: true })
      .then(({ data }) => setBalances(data.balances || {}))
      .catch(() => {});
  }, [result]);

  const handleTransfer = async () => {
    if (!amount || parseFloat(amount) <= 0) { setError("Enter a valid amount"); return; }
    if (!toEmail.trim()) { setError("Enter recipient email"); return; }
    setError(""); setResult(null); setLoading(true);
    try {
      const { data } = await axios.post(`${API}/wallet/transfer`, { amount: parseFloat(amount), currency, to_email: toEmail }, { withCredentials: true });
      setResult(data.message);
      setAmount(""); setToEmail("");
    } catch (e) {
      setError(e.response?.data?.detail || "Transfer failed");
    } finally { setLoading(false); }
  };

  return (
    <div data-testid="transfer-page" className="min-h-screen bg-white dark:bg-[#0B0F19]">
      <div className="sticky top-0 z-50 backdrop-blur-xl bg-white/80 dark:bg-[#0B0F19]/80 border-b border-slate-200/50 dark:border-slate-800/50 px-4 py-3 flex items-center gap-3">
        <button data-testid="transfer-back" onClick={() => navigate("/")} className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
          <ArrowLeft size={20} className="text-slate-600 dark:text-slate-400" />
        </button>
        <h1 className="text-base font-bold text-slate-900 dark:text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>Internal Transfer</h1>
      </div>

      <div className="max-w-md mx-auto px-4 py-6 space-y-6">
        <div className="bg-gradient-to-br from-indigo-500 to-blue-600 rounded-2xl p-5 text-white">
          <ArrowsClockwise size={32} className="mb-2 opacity-80" weight="duotone" />
          <p className="text-xs uppercase tracking-wider opacity-70">Balance: {(balances[currency] || 0).toFixed(2)} {currency}</p>
          <p className="text-sm mt-1 opacity-90">Transfer funds to another Clevva user instantly</p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-xs uppercase tracking-[0.1em] text-slate-400 dark:text-slate-500 font-medium mb-2 block">Currency</label>
            <div className="flex gap-2">
              {["USDT", "BTC", "ETH"].map((c) => (
                <button key={c} data-testid={`transfer-currency-${c.toLowerCase()}`} onClick={() => setCurrency(c)}
                  className={`px-4 py-2 rounded-xl text-xs font-medium transition-all active:scale-95 ${currency === c ? "bg-indigo-500 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"}`}>
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs uppercase tracking-[0.1em] text-slate-400 dark:text-slate-500 font-medium mb-2 block">Recipient Email</label>
            <Input data-testid="transfer-email" type="email" placeholder="recipient@email.com" value={toEmail} onChange={(e) => setToEmail(e.target.value)}
              className="h-11 rounded-xl bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700" />
          </div>

          <div>
            <label className="text-xs uppercase tracking-[0.1em] text-slate-400 dark:text-slate-500 font-medium mb-2 block">Amount</label>
            <Input data-testid="transfer-amount" type="number" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)}
              className="h-12 text-lg font-mono-price rounded-xl bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700" />
          </div>

          {error && <p data-testid="transfer-error" className="text-sm text-red-500 bg-red-50 dark:bg-red-900/20 p-3 rounded-xl">{error}</p>}
          {result && <p data-testid="transfer-success" className="text-sm text-green-600 bg-green-50 dark:bg-green-900/20 p-3 rounded-xl">{result}</p>}

          <button data-testid="transfer-submit" onClick={handleTransfer} disabled={loading}
            className="w-full h-12 bg-indigo-500 text-white rounded-xl font-semibold text-sm hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2">
            {loading ? <Spinner size={18} className="animate-spin" /> : null}
            {loading ? "Processing..." : "Transfer"}
          </button>
        </div>
      </div>
    </div>
  );
}
