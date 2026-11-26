import clsx from "clsx";
import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, Empty, PageHeader, Spinner, Stat, Tabs } from "../components/ui";
import { useAccounts } from "../context/AccountContext";
import api from "../lib/api";
import { dateShort, money, percent, rMultiple, signedMoney, toneForValue } from "../lib/format";

const DIMENSIONS = [
  { value: "symbol", label: "Symbol" },
  { value: "session", label: "Session" },
  { value: "strategy", label: "Strategy" },
  { value: "emotion", label: "Emotion" },
  { value: "weekday", label: "Weekday" },
  { value: "direction", label: "Direction" },
];

export default function Analytics() {
  const { selectedId, account } = useAccounts();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dimension, setDimension] = useState("symbol");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const params = selectedId ? { account_id: selectedId } : {};
    api
      .get("/analytics/dashboard", { params })
      .then((response) => alive && setData(response.data))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [selectedId]);

  const breakdown = useMemo(() => {
    if (!data) return [];
    const rows = data[`by_${dimension}`] || [];
    return rows.map((row) => ({
      ...row,
      label: dimension === "strategy" && row.key !== "unassigned" ? `#${row.key}` : row.key,
    }));
  }, [data, dimension]);

  const calendar = useMemo(() => (data ? data.calendar.slice(-119) : []), [data]);

  if (loading && !data) return <Spinner label="Loading analytics" />;
  if (!data) return <Empty title="Nothing to analyse" description="Close a few trades first." />;

  const summary = data.summary;
  const bestDay = Math.max(...data.equity_curve.map((point) => point.pnl), 0);
  const worstDay = Math.min(...data.equity_curve.map((point) => point.pnl), 0);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="quant lab"
        title="Analytics"
        description="Where your edge actually lives — by instrument, session, playbook and state of mind."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Trades analysed" value={summary.total_trades} sub={`${summary.breakeven} scratch`} />
        <Stat label="Expectancy" value={money(summary.expectancy, account?.currency)} sub={`${rMultiple(summary.expectancy_r)} per trade`} tone={toneForValue(summary.expectancy)} />
        <Stat label="Sharpe (per trade)" value={summary.sharpe.toFixed(2)} sub={`R deviation ${summary.r_std}`} tone="neon" />
        <Stat label="Profit factor" value={summary.profit_factor.toFixed(2)} sub={`${money(summary.gross_win)} won / ${money(summary.gross_loss)} lost`} />
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Equity curve</p>
            <p className="mt-1 text-xs text-slate-500">
              Closed-trade equity, starting at {money(summary.starting_equity, account?.currency)}.
            </p>
          </div>
          <div className="flex gap-4 font-mono text-[11px] text-slate-500">
            <span>Best day <span className="text-profit">{money(bestDay)}</span></span>
            <span>Worst day <span className="text-loss">{money(worstDay)}</span></span>
          </div>
        </div>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.equity_curve} margin={{ top: 6, right: 6, left: -14, bottom: 0 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="date" tickFormatter={dateShort} tickLine={false} axisLine={false} minTickGap={44} />
              <YAxis tickLine={false} axisLine={false} domain={["auto", "auto"]} />
              <Tooltip
                labelFormatter={(value) => dateShort(value)}
                formatter={(value) => [money(value, account?.currency), "Equity"]}
              />
              <Line type="monotone" dataKey="equity" stroke="#38e8ff" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
        <Card>
          <div className="mb-4 space-y-3">
            <div>
              <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Edge breakdown</p>
              <p className="mt-1 text-xs text-slate-500">Net P&L by {dimension}.</p>
            </div>
            <Tabs value={dimension} onChange={setDimension} items={DIMENSIONS} />
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={breakdown} layout="vertical" margin={{ top: 0, right: 12, left: 8, bottom: 0 }}>
                <XAxis type="number" tickLine={false} axisLine={false} hide />
                <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} width={92} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(value) => [money(value, account?.currency), "Net P&L"]} />
                <Bar dataKey="net_pnl" radius={[0, 4, 4, 0]} barSize={14}>
                  {breakdown.map((row, index) => (
                    <Cell key={index} fill={row.net_pnl >= 0 ? "#34f5a1" : "#ff5c7a"} fillOpacity={0.7} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Ranking table</p>
          <p className="mb-3 mt-1 text-xs text-slate-500">Sorted by net profitability.</p>
          <div className="max-h-[300px] overflow-y-auto pr-1">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-ink-950/90 backdrop-blur">
                <tr>
                  <th className="table-head py-2">Key</th>
                  <th className="table-head py-2">Trades</th>
                  <th className="table-head py-2">Win %</th>
                  <th className="table-head py-2">Avg R</th>
                  <th className="table-head py-2 text-right">Net</th>
                </tr>
              </thead>
              <tbody>
                {breakdown.map((row) => (
                  <tr key={row.key} className="border-t border-white/[0.05]">
                    <td className="py-2 capitalize text-slate-300">{row.key}</td>
                    <td className="py-2 font-mono text-slate-500">{row.trades}</td>
                    <td className="py-2 font-mono text-slate-400">{percent(row.win_rate, 0)}</td>
                    <td className={clsx("py-2 font-mono", toneForValue(row.avg_r))}>{rMultiple(row.avg_r)}</td>
                    <td className={clsx("py-2 text-right font-mono", toneForValue(row.net_pnl))}>{signedMoney(row.net_pnl, account?.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Consistency heatmap</p>
            <p className="mt-1 text-xs text-slate-500">Green = profitable day, red = drawdown day. Last 120 days.</p>
          </div>
          <div className="flex items-center gap-2 font-mono text-[10px] text-slate-600">
            <span className="h-3 w-3 rounded-sm bg-loss/70" />
            <span>loss</span>
            <span className="h-3 w-3 rounded-sm bg-white/10" />
            <span>flat</span>
            <span className="h-3 w-3 rounded-sm bg-profit/70" />
            <span>profit</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          {calendar.map((day) => {
            const intensity = Math.min(Math.abs(day.pnl) / 300, 1);
            const style =
              day.pnl > 0
                ? { backgroundColor: `rgba(52, 245, 161, ${0.18 + intensity * 0.6})` }
                : day.pnl < 0
                ? { backgroundColor: `rgba(255, 92, 122, ${0.18 + intensity * 0.6})` }
                : { backgroundColor: "rgba(255,255,255,0.06)" };
            return (
              <div
                key={day.date}
                title={`${day.date} · ${money(day.pnl, account?.currency)} · ${day.trades} trades`}
                className="h-5 w-5 rounded-[4px] transition hover:ring-1 hover:ring-white/40"
                style={style}
              />
            );
          })}
          {calendar.length === 0 && <p className="text-xs text-slate-500">No recent activity.</p>}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">R distribution detail</p>
          <div className="mt-3 space-y-2">
            {data.r_distribution.map((row) => (
              <div key={row.bucket} className="flex items-center gap-3">
                <span className="w-20 font-mono text-[10px] text-slate-500">{row.bucket}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                  <div
                    className={clsx("h-full rounded-full", row.bucket.includes("-") || row.bucket.startsWith("<") ? "bg-loss/70" : "bg-profit/70")}
                    style={{ width: `${Math.max(row.percent, row.count ? 2 : 0)}%` }}
                  />
                </div>
                <span className="w-16 text-right font-mono text-[10px] text-slate-400">{row.count} · {row.percent}%</span>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Trading behaviour</p>
          <div className="mt-3 space-y-2 text-xs">
            {[
              ["Avg hold time", `${summary.avg_hold_hours} h`],
              ["Avg win", money(summary.avg_win, account?.currency)],
              ["Avg loss", money(summary.avg_loss, account?.currency)],
              ["Best trade", money(summary.best_trade, account?.currency)],
              ["Worst trade", money(summary.worst_trade, account?.currency)],
              ["Longest win streak", `${summary.longest_win_streak}`],
              ["Longest loss streak", `${summary.longest_loss_streak}`],
              ["Max drawdown", `${money(summary.max_drawdown, account?.currency)} (${percent(summary.max_drawdown_percent)})`],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between border-b border-white/[0.04] pb-2 last:border-0">
                <span className="text-slate-500">{label}</span>
                <span className="font-mono text-slate-200">{value}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
