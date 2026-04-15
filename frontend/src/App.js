import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import BottomNav from "@/components/BottomNav";
import HomePage from "@/pages/HomePage";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import MarketPage from "@/pages/MarketPage";
import TradePage from "@/pages/TradePage";
import ContractPage from "@/pages/ContractPage";
import AssetsPage from "@/pages/AssetsPage";
import ChatRoomPage from "@/pages/ChatRoomPage";
import AIQuantPage from "@/pages/AIQuantPage";
import RechargePage from "@/pages/RechargePage";
import WithdrawPage from "@/pages/WithdrawPage";
import FollowPage from "@/pages/FollowPage";
import TeamPage from "@/pages/TeamPage";
import FinancePage from "@/pages/FinancePage";
import TransferPage from "@/pages/TransferPage";
import CoinDetailPage from "@/pages/CoinDetailPage";
import AdminDashboardPage from "@/pages/AdminDashboardPage";

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0B0F19]">
        <div className="w-10 h-10 border-3 border-[#2563EB] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (user === false) return <Navigate to="/login" replace />;
  return children;
}

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0B0F19]">
        <div className="w-10 h-10 border-3 border-[#2563EB] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route path="/register" element={user ? <Navigate to="/" replace /> : <RegisterPage />} />
      <Route path="/" element={<ProtectedRoute><HomePage /><BottomNav /></ProtectedRoute>} />
      <Route path="/market" element={<ProtectedRoute><MarketPage /></ProtectedRoute>} />
      <Route path="/trade" element={<ProtectedRoute><TradePage /></ProtectedRoute>} />
      <Route path="/contract" element={<ProtectedRoute><ContractPage /></ProtectedRoute>} />
      <Route path="/assets" element={<ProtectedRoute><AssetsPage /></ProtectedRoute>} />
      <Route path="/chat" element={<ProtectedRoute><ChatRoomPage /></ProtectedRoute>} />
      <Route path="/ai-quant" element={<ProtectedRoute><AIQuantPage /></ProtectedRoute>} />
      <Route path="/recharge" element={<ProtectedRoute><RechargePage /></ProtectedRoute>} />
      <Route path="/withdraw" element={<ProtectedRoute><WithdrawPage /></ProtectedRoute>} />
      <Route path="/follow" element={<ProtectedRoute><FollowPage /></ProtectedRoute>} />
      <Route path="/team" element={<ProtectedRoute><TeamPage /></ProtectedRoute>} />
      <Route path="/finance" element={<ProtectedRoute><FinancePage /></ProtectedRoute>} />
      <Route path="/transfer" element={<ProtectedRoute><TransferPage /></ProtectedRoute>} />
      <Route path="/coin/:coinId" element={<ProtectedRoute><CoinDetailPage /></ProtectedRoute>} />
      <Route path="/admin" element={<ProtectedRoute><AdminDashboardPage /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
