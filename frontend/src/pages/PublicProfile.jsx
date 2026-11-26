import clsx from "clsx";
import { ArrowLeft, BadgeCheck, Lock, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge, Card, Empty, Spinner, Stat } from "../components/ui";
import api, { apiError } from "../lib/api";
import { dateShort, money, percent, rMultiple, signedMoney, toneForValue } from "../lib/format";

export default function PublicProfile() {
  const { username } = useParams();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .get(`/public/${username}`)
      .then((response) => alive && setProfile(response.data))
      .catch((requestError) => alive && setError(apiError(requestError)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [username]);

  if (loading) return <div className="mx-auto max-w-5xl px-4 py-16"><Spinner label="Loading profile" /></div>;

  if (error || !profile) {
    return (
      <div className="grid min-h-screen place-items-center px-4">
        <Card className="max-w-md text-center">
          <Lock className="mx-auto h-8 w-8 text-slate-600" />
          <h1 className="mt-3 font-display text-lg font-semibold text-white">Profile unavailable</h1>
          <p className="mt-1 text-xs text-slate-500">{error || "This trader keeps their stats private."}</p>
          <Link to="/login" className="btn-primary mt-4">Go to FXedge</Link>
        </Card>
      </div>
    );
  }

  const summary = profile.summary;
  const positive = summary.net_pnl >= 0;

  return (
    <div className="relative min-h-screen">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-neon-500/[0.08] to-transparent" />
      <div className="relative mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
        <div className="mb-8 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-slate-400 transition hover:text-white">
            <ArrowLeft className="h-4 w-4" />
            <span className="font-mono text-[10px] uppercase tracking-[0.24em]">fxedge</span>
          </Link>
          <Link to="/login" className="btn-ghost px-3 py-1.5 text-[11px]">
            <Zap className="h-3.5 w-3.5 text-neon-300" /> Build your own
          </Link>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="grid h-16 w-16 place-items-center rounded-2xl border border-neon-400/30 bg-neon-400/10 font-display text-xl uppercase text-neon-300 shadow-glow">
              {profile.username.slice(0, 2)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl font-semibold text-white">{profile.full_name || profile.username}</h1>
                <BadgeCheck className="h-4 w-4 text-neon-300" />
              </div>
              <p className="font-mono text-xs text-slate-500">@{profile.username}</p>
              <p className="mt-1 text-[11px] text-slate-600">
                Journaling since {new Date(profile.joined).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}
              </p>
            </div>
          </div>
          <Badge tone={positive ? "profit" : "loss"}>{positive ? "verified track record" : "in drawdown"}</Badge>
        </div>

        {profile.bio && <p className="mt-5 max-w-2xl text-sm leading-relaxed text-slate-400">{profile.bio}</p>}

        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Net P&L" value={signedMoney(summary.net_pnl)} tone={toneForValue(summary.net_pnl)} sub={`${summary.return_percent > 0 ? "+" : ""}${summary.return_percent}% return`} />
          <Stat label="Win rate" value={percent(summary.win_rate)} tone="neon" sub={`${summary.total_trades} trades`} />
          <Stat label="Profit factor" value={summary.profit_factor?.toFixed(2) ?? "—"} sub={`Avg ${rMultiple(summary.avg_r)}`} />
          <Stat label="Max drawdown" value={percent(summary.max_drawdown_percent)} tone="loss" sub={`Best streak ${summary.longest_win_streak}W`} />
        </div>

        <Card className="mt-4">
          <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Equity curve</p>
          <div className="mt-3 h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={profile.equity_curve} margin={{ top: 6, right: 6, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="publicFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38e8ff" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#38e8ff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" tickFormatter={dateShort} tickLine={false} axisLine={false} minTickGap={40} />
                <YAxis tickLine={false} axisLine={false} domain={["auto", "auto"]} />
                <Tooltip formatter={(value) => [money(value), "Equity"]} labelFormatter={(value) => dateShort(value)} />
                <Area type="monotone" dataKey="equity" stroke="#38e8ff" strokeWidth={2} fill="url(#publicFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          <Card>
            <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Recent executions</p>
            <div className="mt-3">
              {profile.recent_trades.length === 0 ? (
                <Empty title="No closed trades yet" />
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr>
                      <th className="table-head py-2">Symbol</th>
                      <th className="table-head py-2">Side</th>
                      <th className="table-head py-2">R</th>
                      <th className="table-head py-2 text-right">P&L</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.recent_trades.map((trade, index) => (
                      <tr key={index} className="border-t border-white/[0.05]">
                        <td className="py-2 font-mono text-slate-200">{trade.symbol}</td>
                        <td className="py-2">
                          <Badge tone={trade.direction === "long" ? "profit" : "loss"}>{trade.direction}</Badge>
                        </td>
                        <td className={clsx("py-2 font-mono", toneForValue(trade.r_multiple))}>{rMultiple(trade.r_multiple)}</td>
                        <td className={clsx("py-2 text-right font-mono", toneForValue(trade.pnl))}>
                          {trade.pnl === null ? "—" : signedMoney(trade.pnl)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </Card>

          <Card>
            <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Session edge</p>
            <div className="mt-3 space-y-3">
              {profile.by_session.map((row) => (
                <div key={row.key}>
                  <div className="flex justify-between text-xs">
                    <span className="capitalize text-slate-300">{row.key}</span>
                    <span className={clsx("font-mono", toneForValue(row.net_pnl))}>{signedMoney(row.net_pnl)}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
                    <div
                      className={clsx("h-full rounded-full", row.net_pnl >= 0 ? "bg-profit/70" : "bg-loss/70")}
                      style={{ width: `${Math.min(Math.abs(row.win_rate), 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <p className="mt-8 text-center font-mono text-[10px] text-slate-600">
          Stats generated by FXedge · past performance does not guarantee future results
        </p>
      </div>
    </div>
  );
}
