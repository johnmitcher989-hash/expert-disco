import { useLocation, useNavigate } from "react-router-dom";
import { House, ChartLine, ArrowsLeftRight, FileText, Wallet } from "@phosphor-icons/react";

const navItems = [
  { path: "/", icon: House, label: "Home" },
  { path: "/market", icon: ChartLine, label: "Market" },
  { path: "/trade", icon: ArrowsLeftRight, label: "Trade", highlight: true },
  { path: "/contract", icon: FileText, label: "Contract" },
  { path: "/assets", icon: Wallet, label: "Assets" },
];

export default function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <nav
      data-testid="bottom-nav"
      className="fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-[#0B0F19] border-t border-slate-200 dark:border-slate-800 pb-safe"
    >
      <div className="flex justify-around items-center pt-2 pb-3 max-w-7xl mx-auto">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          const Icon = item.icon;
          return (
            <button
              key={item.path}
              data-testid={`nav-${item.label.toLowerCase()}`}
              onClick={() => navigate(item.path)}
              className={`flex flex-col items-center gap-0.5 min-w-[56px] transition-all active:scale-95 ${
                item.highlight
                  ? "relative"
                  : ""
              }`}
            >
              {item.highlight ? (
                <div className={`w-11 h-11 rounded-full flex items-center justify-center -mt-5 shadow-lg ${
                  isActive ? "bg-[#2563EB] dark:bg-[#3B82F6]" : "bg-[#2563EB] dark:bg-[#3B82F6]"
                }`}>
                  <Icon size={22} weight="bold" className="text-white" />
                </div>
              ) : (
                <Icon
                  size={22}
                  weight={isActive ? "fill" : "regular"}
                  className={isActive ? "text-[#2563EB] dark:text-[#3B82F6]" : "text-slate-400 dark:text-slate-500"}
                />
              )}
              <span className={`text-[10px] font-medium ${
                isActive || item.highlight
                  ? "text-[#2563EB] dark:text-[#3B82F6]"
                  : "text-slate-400 dark:text-slate-500"
              }`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
