import clsx from "clsx";
import {
  BarChart3,
  BrainCircuit,
  Calculator,
  Crosshair,
  Dices,
  FileUp,
  LayoutDashboard,
  LogOut,
  Menu,
  NotebookPen,
  Settings,
  ShieldCheck,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAccounts } from "../context/AccountContext";
import { useAuth } from "../context/AuthContext";
import { money, signedMoney, toneForValue } from "../lib/format";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/journal", label: "Trade Journal", icon: NotebookPen },
  { to: "/calculator", label: "Calculators", icon: Calculator },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/montecarlo", label: "Monte Carlo", icon: Dices },
  { to: "/predictor", label: "ML Predictor", icon: BrainCircuit },
  { to: "/strategies", label: "Strategies", icon: Crosshair },
  { to: "/import", label: "CSV Import", icon: FileUp },
  { to: "/settings", label: "Settings", icon: Settings },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { accounts, account, selectAccount, totalBalance } = useAccounts();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[264px_1fr]">
      <aside
        className={clsx(
          "fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col border-r border-white/[0.06] bg-ink-950/95 backdrop-blur-xl transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex items-center justify-between px-5 py-5">
          <NavLink to="/" className="group flex items-center gap-3">
            <span className="relative grid h-9 w-9 place-items-center rounded-xl border border-neon-400/30 bg-neon-400/10 shadow-glow">
              <Zap className="h-4 w-4 text-neon-300" strokeWidth={2.4} />
            </span>
            <span>
              <span className="block font-display text-base font-semibold tracking-[0.18em] text-white">
                FXEDGE
              </span>
              <span className="block font-mono text-[9px] uppercase tracking-[0.32em] text-slate-500">
                trading intelligence
              </span>
            </span>
          </NavLink>
          <button className="text-slate-500 lg:hidden" onClick={() => setOpen(false)}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                clsx(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition",
                  isActive
                    ? "bg-neon-400/10 text-white shadow-[inset_0_0_0_1px_rgba(56,232,255,0.2)]"
                    : "text-slate-500 hover:bg-white/[0.03] hover:text-slate-200"
                )
              }
            >
              {({ isActive }) => (
                <>
                  <item.icon
                    className={clsx("h-4 w-4", isActive ? "text-neon-300" : "text-slate-600 group-hover:text-slate-400")}
                    strokeWidth={1.8}
                  />
                  <span className="font-medium">{item.label}</span>
                  {isActive && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-neon-400 shadow-[0_0_8px_2px_rgba(56,232,255,0.6)]" />}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-white/[0.06] px-3 py-4">
          <div className="mb-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
            <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Total equity</p>
            <p className="mt-1 font-mono text-lg font-semibold text-white">{money(totalBalance)}</p>
            <p className="mt-0.5 font-mono text-[10px] text-slate-500">
              {accounts.length} account{accounts.length === 1 ? "" : "s"} linked
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-xl px-2 py-2">
            <div className="grid h-8 w-8 place-items-center rounded-full border border-white/10 bg-white/[0.04] font-mono text-xs uppercase text-neon-300">
              {(user?.username || "u").slice(0, 2)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-slate-200">{user?.username}</p>
              <p className="truncate text-[10px] text-slate-500">{user?.email}</p>
            </div>
            <button onClick={handleLogout} className="text-slate-500 transition hover:text-loss" title="Sign out">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {open && (
        <div className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)} />
      )}

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-white/[0.06] bg-ink-950/80 px-4 py-3 backdrop-blur-xl sm:px-6">
          <button className="text-slate-400 lg:hidden" onClick={() => setOpen(true)}>
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex flex-1 items-center gap-2">
            <ShieldCheck className="hidden h-4 w-4 text-neon-400/70 sm:block" />
            <span className="hidden font-mono text-[10px] uppercase tracking-[0.28em] text-slate-600 sm:block">
              risk engine online
            </span>
          </div>
          <div className="flex items-center gap-3">
            {account && (
              <div className="hidden text-right sm:block">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-600">Equity</p>
                <p className={clsx("font-mono text-sm font-semibold", toneForValue(account.balance - account.starting_balance))}>
                  {money(account.balance, account.currency)}
                </p>
              </div>
            )}
            <select
              value={account?.id || ""}
              onChange={(event) => selectAccount(Number(event.target.value))}
              className="max-w-[190px] rounded-xl border border-white/10 bg-ink-900 px-3 py-2 font-mono text-xs text-slate-200 outline-none focus:border-neon-400/50"
            >
              {accounts.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {money(item.balance, item.currency)}
                </option>
              ))}
            </select>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
