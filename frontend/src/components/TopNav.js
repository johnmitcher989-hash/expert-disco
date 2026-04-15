import { useTheme } from "@/contexts/ThemeContext";
import { Input } from "@/components/ui/input";
import { MagnifyingGlass, Bell, Globe, Moon, Sun, Check } from "@phosphor-icons/react";
import { useState, useEffect, useCallback, useRef } from "react";
import axios from "axios";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function TopNav() {
  const { theme, toggleTheme } = useTheme();
  const [searchQuery, setSearchQuery] = useState("");
  const [showNotifs, setShowNotifs] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const dropdownRef = useRef(null);

  const fetchNotifications = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/notifications`, { withCredentials: true });
      const newNotifs = data.notifications || [];
      const newUnread = data.unread_count || 0;

      // Browser push notification for new items
      if (newUnread > unreadCount && newNotifs.length > 0 && notifications.length > 0) {
        const latest = newNotifs[0];
        if (latest && !latest.read && "Notification" in window && Notification.permission === "granted") {
          new Notification(latest.title, {
            body: latest.message,
            icon: "/favicon.ico",
            tag: latest.timestamp,
          });
        }
      }

      setNotifications(newNotifs);
      setUnreadCount(newUnread);
    } catch { /* ignore */ }
  }, [unreadCount, notifications.length]);

  // Request browser notification permission on mount
  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  useEffect(() => {
    const handleClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowNotifs(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const markAllRead = async () => {
    try {
      await axios.post(`${API}/notifications/read-all`, {}, { withCredentials: true });
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch { /* ignore */ }
  };

  const getNotifIcon = (type) => {
    const colors = {
      deposit: "bg-green-100 dark:bg-green-900/30 text-green-600",
      withdrawal: "bg-amber-100 dark:bg-amber-900/30 text-amber-600",
      transfer: "bg-blue-100 dark:bg-blue-900/30 text-blue-600",
      follow: "bg-pink-100 dark:bg-pink-900/30 text-pink-600",
    };
    return colors[type] || "bg-slate-100 dark:bg-slate-800 text-slate-500";
  };

  return (
    <nav
      data-testid="top-nav"
      className="sticky top-0 z-50 backdrop-blur-xl bg-white/80 dark:bg-[#0B0F19]/80 border-b border-slate-200/50 dark:border-slate-800/50 px-4 py-2.5"
    >
      <div className="flex items-center gap-3 max-w-7xl mx-auto">
        <span className="text-base font-black text-[#2563EB] dark:text-[#3B82F6] tracking-tight shrink-0" style={{ fontFamily: 'Chivo, sans-serif' }}>Clevva</span>
        <div className="flex-1 relative">
          <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" size={16} />
          <Input
            data-testid="search-input"
            placeholder="Enter search content"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 pr-20 h-9 bg-slate-100 dark:bg-slate-800 border-none rounded-full text-sm"
          />
          <button
            data-testid="search-button"
            className="absolute right-1 top-1/2 -translate-y-1/2 bg-[#2563EB] dark:bg-[#3B82F6] text-white px-4 py-1 rounded-full text-xs font-medium hover:opacity-90 active:scale-95 transition-all"
          >
            Search
          </button>
        </div>

        <button
          data-testid="theme-toggle"
          onClick={toggleTheme}
          className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors active:scale-95"
        >
          {theme === "dark" ? (
            <Sun size={20} className="text-yellow-400" weight="fill" />
          ) : (
            <Moon size={20} className="text-slate-600" weight="fill" />
          )}
        </button>

        <button data-testid="language-button" className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
          <Globe size={20} className="text-slate-500 dark:text-slate-400" />
        </button>

        {/* Notification Bell with Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            data-testid="notifications-button"
            onClick={() => setShowNotifs(!showNotifs)}
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors relative"
          >
            <Bell size={20} className="text-slate-500 dark:text-slate-400" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          {showNotifs && (
            <div
              data-testid="notifications-dropdown"
              className="absolute right-0 top-full mt-2 w-80 max-h-96 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden z-50"
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>Notifications</h3>
                {unreadCount > 0 && (
                  <button
                    data-testid="mark-all-read-button"
                    onClick={markAllRead}
                    className="text-xs text-[#2563EB] dark:text-[#3B82F6] font-medium hover:underline flex items-center gap-1"
                  >
                    <Check size={12} /> Mark all read
                  </button>
                )}
              </div>
              <div className="overflow-y-auto max-h-72 scrollbar-hide">
                {notifications.length === 0 ? (
                  <div className="py-8 text-center">
                    <Bell size={28} className="text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                    <p className="text-sm text-slate-400">No notifications yet</p>
                  </div>
                ) : (
                  notifications.map((notif, i) => (
                    <div
                      key={i}
                      data-testid={`notification-item-${i}`}
                      className={`px-4 py-3 border-b border-slate-50 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${
                        !notif.read ? "bg-blue-50/50 dark:bg-blue-900/10" : ""
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${getNotifIcon(notif.type)}`}>
                          <Bell size={14} weight="fill" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-white">{notif.title}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">{notif.message}</p>
                          <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                            {notif.timestamp ? new Date(notif.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ""}
                          </p>
                        </div>
                        {!notif.read && <span className="w-2 h-2 bg-[#2563EB] rounded-full shrink-0 mt-2" />}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
