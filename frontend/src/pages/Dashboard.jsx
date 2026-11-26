import clsx from "clsx";
import { ArrowDownRight, ArrowUpRight, Flame, ShieldAlert, Target, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge, Card, Empty, PageHeader, Spinner, Stat } from "../components/ui";
import { useAccounts } from "../context/AccountContext";
import api from "../lib/api";
import { dateShort, money, percent, rMultiple, signedMoney, toneForValue } from "../lib/format";

export default function Dashboard() {
  const { account, selectedId } = useAccounts();
  const [dashboard, setDashboard] = useState(null);
  const [risk, setRisk] = useState([]);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const params = selectedId ? { account_id: selectedId } : {};
    Promise.all([
      api.get("/analytics/dashboard", { params }),
      api.get("/risk/guardrails"),
      api.get("/trades", { params: { ...params, limit: 6 } }),
    ])
      .then(([dash, guard, trades]) => {
        if (!alive) return;
        setDashboard(dash.data);
        setRisk(guard.data);
        setRecent(trades.data.items);
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [selectedId]);

  if (loading && !dashboard) return <Spinner label="Compiling statistics" />;
  if (!dashboard) return <Empty title="No data yet" description="Add your first trade to unlock the dashboard." />;

  const summary = dashboard.summary;
  const curve = dashboard.equity_curve;
  const distribution = dashboard.r_distribution;
  const sessions = dashboard.by_session;
  const guard = risk.find((item) => item.account_id === selectedId) || risk[0];
  const positive = summary.net_pnl >= 0;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="command center"
        title={`Welcome back${account ? ` · ${account.name}` : ""}`}
        description="Every number below is computed from your closed trades, live."
        actions={
          <>
            <Link to="/journal" className="btn-ghost">New trade</Link>
            <Link to="/montecarlo" className="btn-primary">Run simulation</Link>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Net P&L"
          value={signedMoney(summary.net_pnl, account?.currency)}
          sub={`${summary.total_trades} closed trades`}
          tone={toneForValue(summary.net_pnl)}
          icon={TrendingUp}
        />
        <Stat label="Win rate" value={percent(summary.win_rate)} sub={`${summary.wins}W / ${summary.losses}L`} tone="neon" icon={Target} />
        <Stat label="Profit factor" value={summary.profit_factor.toFixed(2)} sub={`Expectancy ${rMultiple(summary.expectancy_r)}`} />
        <Stat
          label="Max drawdown"
          value={`${summary.max_drawdown_percent.toFixed(1)}%`}
          sub={money(summary.max_drawdown, account?.currency)}
          tone="loss"
          icon={ArrowDownRight}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.65fr_1fr]">
        <Card className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Equity curve</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-white">
                {money(summary.current_equity, account?.currency)}
              </p>
            </div>
            <Badge tone={positive ? "profit" : "loss"}>
              {positive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
              {`${summary.return_percent > 0 ? "+" : ""}${summary.return_percent.toFixed(2)}%`}
            </Badge>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={curve} margin={{ top: 5, right: 6, bottom: 0, left: -12 }}>
                <defs>
                  <linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38e8ff" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#38e8ff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" tickFormatter={dateShort} tickLine={false} axisLine={false} minTickGap={40} />
                <YAxis tickLine={false} axisLine={false} domain={["auto", "auto"]} tickFormatter={(value) => `${Math.round(value / 100) / 10}k`} />
                <Tooltip
                  formatter={(value) => [money(value, account?.currency), "Equity"]}
                  labelFormatter={(label) => dateShort(label)}
                />
                <Area type="monotone" dataKey="equity" stroke="#38e8ff" strokeWidth={2} fill="url(#equityFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Risk guardrails</p>
              <p className="mt-1 font-display text-sm font-medium text-white">
                {guard ? `${guard.account_name} · ${guard.status}` : "No accounts"}
              </p>
            </div>
            <ShieldAlert className={clsx("h-5 w-5", guard?.status === "locked" ? "text-loss" : guard?.status === "watch" ? "text-amber-300" : "text-profit")} />
          </div>

          {guard ? (
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-500">Daily loss budget</span>
                  <span className="font-mono text-slate-300">{guard.daily_budget_used_percent}%</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className={clsx(
                      "h-full rounded-full transition-all",
                      guard.daily_budget_used_percent > 70 ? "bg-loss" : "bg-neon-400"
                    )}
                    style={{ width: `${Math.min(guard.daily_budget_used_percent, 100)}%` }}
                  />
                </div>
                <div className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-600">
                  <span>today {signedMoney(guard.day_pnl, account?.currency)}</span>
                  <span>limit −{money(guard.daily_loss_limit, account?.currency)}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <p className="text-[9px] uppercase tracking-[0.16em] text-slate-600">Open risk</p>
                  <p className="mt-1 font-mono text-sm text-white">{money(guard.open_risk, account?.currency)}</p>
                  <p className="text-[10px] text-slate-600">{guard.open_risk_percent}% of equity</p>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <p className="text-[9px] uppercase tracking-[0.16em] text-slate-600">Week P&L</p>
                  <p className={clsx("mt-1 font-mono text-sm", toneForValue(guard.week_pnl))}>{signedMoney(guard.week_pnl, account?.currency)}</p>
                  <p className="text-[10px] text-slate-600">{guard.open_trades} open</p>
                </div>
              </div>

              <div className="space-y-1.5">
                {guard.alerts.slice(0, 3).map((alert, index) => (
                  <p
                    key={index}
                    className={clsx(
                      "rounded-lg border px-2.5 py-2 text-[11px]",
                      alert.level === "critical"
                        ? "border-loss/30 bg-loss/10 text-loss"
                        : alert.level === "warning"
                        ? "border-amber-400/25 bg-amber-400/10 text-amber-200"
                        : "border-profit/20 bg-profit/[0.06] text-profit/90"
                    )}
                  >
                    {alert.message}
                  </p>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">Create an account in settings to activate guardrails.</p>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">R-multiple distribution</p>
          <p className="mb-3 mt-1 text-xs text-slate-500">Shape of your edge — every closed trade bucketed by R.</p>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distribution} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <XAxis dataKey="bucket" tickLine={false} axisLine={false} interval={0} angle={-22} textAnchor="end" height={46} tick={{ fontSize: 9 }} />
                <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip formatter={(value) => [`${value} trades`, "Count"]} />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {distribution.map((entry, index) => (
                    <Cell key={index} fill={entry.bucket.includes("-") || entry.bucket.includes("<") ? "#ff5c7a" : "#34f5a1"} fillOpacity={0.75} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Session edge</p>
          <p className="mb-3 mt-1 text-xs text-slate-500">Net P&L grouped by trading session.</p>
          <div className="space-y-3">
            {sessions.length === 0 && <p className="text-xs text-slate-500">No closed trades yet.</p>}
            {sessions.map((row) => {
              const width = Math.min(Math.abs(row.net_pnl) / Math.max(...sessions.map((s) => Math.abs(s.net_pnl)), 1) * 100, 100);
              return (
                <div key={row.key}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium capitalize text-slate-300">{row.key}</span>
                    <span className="font-mono text-slate-400">
                      {row.trades}t · {percent(row.win_rate, 0)} · <span className={toneForValue(row.net_pnl)}>{signedMoney(row.net_pnl, account?.currency)}</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
                    <div
                      className={clsx("h-full rounded-full", row.net_pnl >= 0 ? "bg-profit/70" : "bg-loss/70")}
                      style={{ width: `${Math.max(width, 3)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Card>
          <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Performance core</p>
          <div className="mt-3 space-y-2.5 text-xs">
            {[
              ["Average win", money(summary.avg_win, account?.currency)],
              ["Average loss", money(summary.avg_loss, account?.currency)],
              ["Average R", rMultiple(summary.avg_r)],
              ["Expectancy / trade", money(summary.expectancy, account?.currency)],
              ["Sharpe (per trade)", summary.sharpe.toFixed(2)],
              ["Best / worst", `${money(summary.best_trade)} / ${money(summary.worst_trade)}`],
              ["Avg hold", `${summary.avg_hold_hours}h`],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between border-b border-white/[0.04] pb-2 last:border-0">
                <span className="text-slate-500">{label}</span>
                <span className="font-mono text-slate-200">{value}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[11px] text-slate-400">
            <Flame className={clsx("h-3.5 w-3.5", summary.current_streak_type === "win" ? "text-profit" : "text-loss")} />
            {summary.current_streak > 0
              ? `${summary.current_streak} ${summary.current_streak_type} streak · best ${summary.longest_win_streak}W`
              : `Longest streaks ${summary.longest_win_streak}W / ${summary.longest_loss_streak}L`}
          </div>
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Latest trades</p>
            <Link to="/journal" className="text-[11px] text-neon-400 hover:text-neon-300">View journal →</Link>
          </div>
          {recent.length === 0 ? (
            <Empty title="No trades logged" description="Open the journal and add your first setup." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-xs">
                <thead>
                  <tr className="table-head">
                    <th className="pb-2">Symbol</th>
                    <th className="pb-2">Side</th>
                    <th className="pb-2">R</th>
                    <th className="pb-2">P&L</th>
                    <th className="pb-2">Status</th>
                    <th className="pb-2 text-right">Opened</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((trade) => (
                    <tr key={trade.id} className="border-t border-white/[0.05]">
                      <td className="py-2 font-mono font-medium text-slate-200">{trade.symbol}</td>
                      <td className="py-2">
                        <Badge tone={trade.direction === "long" ? "profit" : "loss"}>{trade.direction}</Badge>
                      </td>
                      <td className={clsx("py-2 font-mono", toneForValue(trade.r_multiple))}>{rMultiple(trade.r_multiple)}</td>
                      <td className={clsx("py-2 font-mono", toneForValue(trade.pnl))}>{trade.pnl === null ? "—" : signedMoney(trade.pnl)}</td>
                      <td className="py-2">
                        <span className={clsx("font-mono text-[10px] uppercase", trade.status === "open" ? "text-neon-400" : "text-slate-500")}>
                          {trade.status}
                        </span>
                      </td>
                      <td className="py-2 text-right font-mono text-slate-500">{dateShort(trade.opened_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
