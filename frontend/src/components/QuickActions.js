import { useNavigate } from "react-router-dom";
import {
  CreditCard, ChatCircle, Users,
  ChartBar, ArrowsClockwise,
  CurrencyDollar, Star
} from "@phosphor-icons/react";

const actions = [
  { icon: CreditCard, label: "Recharge", color: "bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400", path: "/recharge" },
  { icon: ChatCircle, label: "Chat Room", color: "bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400", path: "/chat" },
  { icon: CurrencyDollar, label: "Withdraw", color: "bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400", path: "/withdraw" },
  { icon: Star, label: "Follow", color: "bg-pink-50 dark:bg-pink-900/30 text-pink-600 dark:text-pink-400", path: "/follow" },
  { icon: Users, label: "Team", color: "bg-violet-50 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400", path: "/team" },
  { icon: ChartBar, label: "Finance", color: "bg-orange-50 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400", path: "/finance" },
  { icon: ArrowsClockwise, label: "Transfer", color: "bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400", path: "/transfer" },
];

export default function QuickActions() {
  const navigate = useNavigate();

  return (
    <div data-testid="quick-actions" className="px-4">
      <div className="flex flex-wrap justify-center gap-x-6 gap-y-5">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.label}
              data-testid={`action-${action.label.toLowerCase().replace(/\s/g, '-')}`}
              onClick={() => navigate(action.path)}
              className="flex flex-col items-center gap-1.5 transition-all active:scale-95 w-16"
            >
              <div className={`w-12 h-12 rounded-full flex items-center justify-center ${action.color} transition-colors`}>
                <Icon size={22} weight="duotone" />
              </div>
              <span className="text-[10px] md:text-xs font-medium text-slate-600 dark:text-slate-400">
                {action.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
