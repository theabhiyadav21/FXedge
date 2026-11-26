import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { useAuth } from "./context/AuthContext";
import Analytics from "./pages/Analytics";
import Auth from "./pages/Auth";
import CalculatorPage from "./pages/Calculator";
import Dashboard from "./pages/Dashboard";
import ImportPage from "./pages/Import";
import Journal from "./pages/Journal";
import MonteCarlo from "./pages/MonteCarlo";
import Predictor from "./pages/Predictor";
import PublicProfile from "./pages/PublicProfile";
import SettingsPage from "./pages/Settings";
import Strategies from "./pages/Strategies";

function Booting() {
  return (
    <div className="grid min-h-screen place-items-center">
      <div className="text-center">
        <div className="mx-auto h-10 w-10 animate-pulseGlow rounded-xl border border-neon-400/40 bg-neon-400/10" />
        <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.4em] text-slate-600">syncing session</p>
      </div>
    </div>
  );
}

export default function App() {
  const { user, booting } = useAuth();
  if (booting) return <Booting />;

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Auth />} />
      <Route path="/u/:username" element={<PublicProfile />} />
      {user ? (
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="/journal" element={<Journal />} />
          <Route path="/calculator" element={<CalculatorPage />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/montecarlo" element={<MonteCarlo />} />
          <Route path="/predictor" element={<Predictor />} />
          <Route path="/strategies" element={<Strategies />} />
          <Route path="/import" element={<ImportPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      ) : (
        <Route path="*" element={<Navigate to="/login" replace />} />
      )}
      <Route path="*" element={<Navigate to={user ? "/" : "/login"} replace />} />
    </Routes>
  );
}
