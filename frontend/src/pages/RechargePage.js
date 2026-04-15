import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, CreditCard, Copy, Check, Spinner, ArrowsClockwise, ShieldCheck, LinkSimple } from "@phosphor-icons/react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const NETWORK_COLORS = {
  ETH: { bg: "bg-indigo-100 dark:bg-indigo-900/30", text: "text-indigo-600 dark:text-indigo-400", accent: "bg-indigo-500" },
  BTC: { bg: "bg-amber-100 dark:bg-amber-900/30", text: "text-amber-600 dark:text-amber-400", accent: "bg-amber-500" },
  BSC: { bg: "bg-yellow-100 dark:bg-yellow-900/30", text: "text-yellow-600 dark:text-yellow-400", accent: "bg-yellow-500" },
  TRX: { bg: "bg-red-100 dark:bg-red-900/30", text: "text-red-600 dark:text-red-400", accent: "bg-red-500" },
};

const STATUS_COLORS = {
  pending: "bg-amber-100 dark:bg-amber-900/30 text-amber-600",
  confirming: "bg-blue-100 dark:bg-blue-900/30 text-blue-600",
  confirmed: "bg-green-100 dark:bg-green-900/30 text-green-600",
  failed: "bg-red-100 dark:bg-red-900/30 text-red-600",
};

export default function RechargePage() {
  const navigate = useNavigate();
  const [networks, setNetworks] = useState({});
  const [selectedNetwork, setSelectedNetwork] = useState("ETH");
  const [depositAddress, setDepositAddress] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [txs, setTxs] = useState([]);
  const [txLoading, setTxLoading] = useState(true);

  // Simulate deposit state
  const [simAmount, setSimAmount] = useState("");
  const [simToken, setSimToken] = useState("USDT");
  const [simLoading, setSimLoading] = useState(false);
  const [simResult, setSimResult] = useState(null);
  const [simError, setSimError] = useState("");

  const fetchNetworks = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/blockchain/networks`);
      setNetworks(data.networks || {});
    } catch { /* ignore */ }
  }, []);

  const fetchTxs = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/blockchain/transactions`, { withCredentials: true });
      setTxs(data.transactions || []);
    } catch { /* ignore */ }
    finally { setTxLoading(false); }
  }, []);

  useEffect(() => { fetchNetworks(); fetchTxs(); }, [fetchNetworks, fetchTxs]);

  const generateAddress = async (network) => {
    setSelectedNetwork(network);
    setGenerating(true);
    setDepositAddress(null);
    try {
      const { data } = await axios.post(`${API}/blockchain/deposit/create`, { network, token: "native" }, { withCredentials: true });
      setDepositAddress(data);
    } catch (e) { console.error(e); }
    finally { setGenerating(false); }
  };

  const copyAddress = () => {
    if (depositAddress?.address) {
      navigator.clipboard.writeText(depositAddress.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const simulateDeposit = async () => {
    if (!simAmount || parseFloat(simAmount) <= 0) { setSimError("Enter a valid amount"); return; }
    setSimError(""); setSimResult(null); setSimLoading(true);
    try {
      const { data } = await axios.post(`${API}/blockchain/deposit/simulate`,
        { network: selectedNetwork, token: simToken, amount: parseFloat(simAmount) },
        { withCredentials: true }
      );
      setSimResult(data);
      setSimAmount("");
      fetchTxs();
    } catch (e) {
      setSimError(e.response?.data?.detail || "Simulation failed");
    } finally { setSimLoading(false); }
  };

  const netColors = NETWORK_COLORS[selectedNetwork] || NETWORK_COLORS.ETH;
  const netInfo = networks[selectedNetwork] || {};

  return (
    <div data-testid="recharge-page" className="min-h-screen bg-white dark:bg-[#0B0F19]">
      <div className="sticky top-0 z-50 backdrop-blur-xl bg-white/80 dark:bg-[#0B0F19]/80 border-b border-slate-200/50 dark:border-slate-800/50 px-4 py-3 flex items-center gap-3">
        <button data-testid="recharge-back" onClick={() => navigate("/")} className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
          <ArrowLeft size={20} className="text-slate-600 dark:text-slate-400" />
        </button>
        <h1 className="text-base font-bold text-slate-900 dark:text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>Blockchain Deposit</h1>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        {/* Security Banner */}
        <div className="flex items-center gap-3 p-3 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
          <ShieldCheck size={20} className="text-[#2563EB] shrink-0" weight="fill" />
          <p className="text-xs text-blue-700 dark:text-blue-300">All deposits are verified on-chain with required block confirmations before crediting.</p>
        </div>

        {/* Network Selector */}
        <div>
          <p className="text-xs uppercase tracking-[0.1em] text-slate-400 dark:text-slate-500 font-medium mb-3" style={{ fontFamily: 'Chivo, sans-serif' }}>Select Network</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {Object.entries(networks).map(([key, net]) => {
              const c = NETWORK_COLORS[key] || NETWORK_COLORS.ETH;
              return (
                <button key={key} data-testid={`network-${key.toLowerCase()}`}
                  onClick={() => generateAddress(key)}
                  className={`p-3 rounded-xl border transition-all active:scale-95 ${
                    selectedNetwork === key
                      ? `border-[#2563EB] dark:border-[#3B82F6] ${c.bg}`
                      : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}>
                  <p className={`text-sm font-bold ${c.text}`}>{key}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">{net.name}</p>
                  <p className="text-[10px] text-slate-400">{net.type}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Deposit Address */}
        {generating ? (
          <div className="flex items-center justify-center py-8">
            <Spinner size={24} className="text-[#2563EB] animate-spin" />
          </div>
        ) : depositAddress ? (
          <div data-testid="deposit-address-card" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.1em] text-slate-400 font-medium">Your {selectedNetwork} Deposit Address</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{netInfo.type} · {netInfo.confirmations} confirmations required</p>
              </div>
              <span className={`w-2 h-2 rounded-full ${netColors.accent}`} />
            </div>

            <div className="bg-slate-50 dark:bg-slate-800 rounded-xl p-3">
              <p className="font-mono-price text-xs text-slate-900 dark:text-white break-all leading-relaxed">
                {depositAddress.address}
              </p>
            </div>

            <button data-testid="copy-address-btn" onClick={copyAddress}
              className="w-full py-2.5 rounded-xl bg-[#2563EB] dark:bg-[#3B82F6] text-white text-sm font-medium flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.98] transition-all">
              {copied ? <><Check size={16} /> Copied</> : <><Copy size={16} /> Copy Address</>}
            </button>

            <p className="text-[10px] text-center text-red-500 font-medium">Only send {selectedNetwork} network tokens to this address. Other networks will result in permanent loss.</p>
          </div>
        ) : (
          <div className="text-center py-8">
            <CreditCard size={32} className="text-slate-300 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm text-slate-400">Select a network above to generate your deposit address</p>
          </div>
        )}

        {/* Simulate Deposit (for testing) */}
        {depositAddress && (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-4 space-y-3">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <ArrowsClockwise size={12} /> Test Deposit Simulation
            </p>
            <div className="flex gap-2">
              {["USDT", "ETH", "BTC", "BNB"].map((t) => (
                <button key={t} onClick={() => setSimToken(t)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    simToken === t ? "bg-[#2563EB] text-white" : "bg-white dark:bg-slate-700 text-slate-500"
                  }`}>{t}</button>
              ))}
            </div>
            <div className="flex gap-2">
              <Input data-testid="sim-deposit-amount" type="number" placeholder="Amount" value={simAmount}
                onChange={(e) => setSimAmount(e.target.value)}
                className="flex-1 h-10 rounded-xl bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-600 font-mono-price" />
              <button data-testid="sim-deposit-btn" onClick={simulateDeposit} disabled={simLoading}
                className="px-5 h-10 rounded-xl bg-[#34C759] text-white text-sm font-medium hover:opacity-90 active:scale-95 transition-all disabled:opacity-50 flex items-center gap-1.5">
                {simLoading ? <Spinner size={14} className="animate-spin" /> : null}
                Simulate
              </button>
            </div>
            {simError && <p className="text-xs text-red-500">{simError}</p>}
            {simResult && (
              <div data-testid="sim-deposit-result" className="bg-green-50 dark:bg-green-900/20 rounded-xl p-3 space-y-1">
                <p className="text-xs text-green-600 font-medium">{simResult.message}</p>
                <a href={simResult.explorer_url} target="_blank" rel="noopener noreferrer"
                  className="text-[10px] text-blue-500 flex items-center gap-1 hover:underline">
                  <LinkSimple size={10} /> View on Explorer
                </a>
              </div>
            )}
          </div>
        )}

        {/* Transaction History */}
        <div>
          <p className="text-xs uppercase tracking-[0.1em] text-slate-400 dark:text-slate-500 font-medium mb-3" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Deposit History
          </p>
          {txLoading ? (
            Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse mb-2" />)
          ) : txs.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-6">No blockchain deposits yet</p>
          ) : (
            <div className="space-y-2">
              {txs.map((tx, i) => {
                const nc = NETWORK_COLORS[tx.network] || NETWORK_COLORS.ETH;
                const sc = STATUS_COLORS[tx.status] || STATUS_COLORS.pending;
                return (
                  <div key={i} data-testid={`blockchain-tx-${i}`}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B]">
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center ${nc.bg}`}>
                        <span className={`text-xs font-bold ${nc.text}`}>{tx.network}</span>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          +{tx.amount} {tx.currency}
                        </p>
                        <p className="text-[10px] text-slate-400 font-mono-price">
                          {tx.tx_hash ? `${tx.tx_hash.slice(0, 12)}...${tx.tx_hash.slice(-6)}` : "—"}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${sc}`}>
                        {tx.status}
                      </span>
                      <p className="text-[10px] text-slate-400 mt-1">
                        {tx.confirmations !== undefined ? `${tx.confirmations}/${tx.confirmations_required || "—"} conf` : ""}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
