import TopNav from "@/components/TopNav";
import BottomNav from "@/components/BottomNav";
import { FileText } from "@phosphor-icons/react";

export default function ContractPage() {
  return (
    <div data-testid="contract-page" className="min-h-screen bg-white dark:bg-[#0B0F19] pb-20">
      <TopNav />
      <div className="max-w-4xl mx-auto px-4 pt-8 flex flex-col items-center justify-center min-h-[60vh]">
        <div className="w-20 h-20 bg-blue-50 dark:bg-blue-900/30 rounded-2xl flex items-center justify-center mb-4">
          <FileText size={36} className="text-[#2563EB] dark:text-[#3B82F6]" weight="duotone" />
        </div>
        <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight mb-2" style={{ fontFamily: 'Chivo, sans-serif' }}>
          Clevva Futures & Contracts
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 text-center max-w-xs">
          Perpetual and delivery contracts with up to 125x leverage coming soon.
        </p>
      </div>
      <BottomNav />
    </div>
  );
}
