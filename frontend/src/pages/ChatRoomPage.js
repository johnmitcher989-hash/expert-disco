import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { PaperPlaneRight, ArrowLeft } from "@phosphor-icons/react";

export default function ChatRoomPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [connected, setConnected] = useState(false);
  const wsRef = useRef(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (!user) return;
    const backendUrl = process.env.REACT_APP_BACKEND_URL;
    const wsUrl = backendUrl.replace("https://", "wss://").replace("http://", "ws://");
    const ws = new WebSocket(`${wsUrl}/api/ws/chat?name=${encodeURIComponent(user.name || "Anonymous")}`);
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onerror = () => setConnected(false);

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        setMessages((prev) => [...prev, msg]);
      } catch (e) {
        console.error("Parse error", e);
      }
    };

    return () => {
      ws.close();
    };
  }, [user]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = () => {
    if (!input.trim() || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ text: input.trim() }));
    setInput("");
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div data-testid="chat-room-page" className="min-h-screen flex flex-col bg-white dark:bg-[#0B0F19]">
      {/* Chat Header */}
      <div className="sticky top-0 z-50 backdrop-blur-xl bg-white/80 dark:bg-[#0B0F19]/80 border-b border-slate-200/50 dark:border-slate-800/50 px-4 py-3 flex items-center gap-3">
        <button
          data-testid="chat-back-button"
          onClick={() => navigate("/")}
          className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <ArrowLeft size={20} className="text-slate-600 dark:text-slate-400" />
        </button>
        <div>
          <h1 className="text-base font-bold text-slate-900 dark:text-white" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Clevva Chat
          </h1>
          <p className="text-[10px] text-slate-400">
            {connected ? (
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-[#34C759] rounded-full inline-block" /> Online
              </span>
            ) : "Connecting..."}
          </p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 scrollbar-hide">
        {messages.map((msg, i) => {
          if (msg.type === "system") {
            return (
              <div key={i} className="text-center">
                <span className="text-[10px] text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full">
                  {msg.text}
                </span>
              </div>
            );
          }
          const isOwn = msg.name === (user?.name || "Anonymous");
          return (
            <div key={i} className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[75%] px-3.5 py-2.5 rounded-2xl ${
                  isOwn
                    ? "bg-[#2563EB] dark:bg-[#3B82F6] text-white rounded-br-md"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-bl-md"
                }`}
              >
                {!isOwn && (
                  <p className="text-[10px] font-semibold text-[#2563EB] dark:text-[#3B82F6] mb-0.5">{msg.name}</p>
                )}
                <p className="text-sm leading-relaxed">{msg.text}</p>
                <p className={`text-[9px] mt-1 ${isOwn ? "text-white/60" : "text-slate-400 dark:text-slate-500"}`}>
                  {msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ""}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="sticky bottom-0 bg-white dark:bg-[#0B0F19] border-t border-slate-200 dark:border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <input
            data-testid="chat-input"
            type="text"
            placeholder="Type a message..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            className="flex-1 h-10 px-4 rounded-full bg-slate-100 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
          />
          <button
            data-testid="chat-send-button"
            onClick={sendMessage}
            disabled={!input.trim() || !connected}
            className="w-10 h-10 rounded-full bg-[#2563EB] dark:bg-[#3B82F6] flex items-center justify-center text-white hover:opacity-90 active:scale-95 transition-all disabled:opacity-40"
          >
            <PaperPlaneRight size={18} weight="fill" />
          </button>
        </div>
      </div>
    </div>
  );
}
