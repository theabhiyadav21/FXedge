import clsx from "clsx";
import { Dices, Play } from "lucide-react";
import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, Empty, ErrorNote, Field, PageHeader, Stat } from "../components/ui";
import { useAccounts } from "../context/AccountContext";
import api, { apiError } from "../lib/api";
import { money, number, percent } from "../lib/format";

export default function MonteCarlo() {
  const { account, selectedId } = useAccounts();
  const [form, setForm] = useState({
    simulations: "2000",
    trades_per_simulation: "100",
    risk_percent: "",
    starting_balance: "",
  });
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const update = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const run = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post("/montecarlo/run", {
        account_id: selectedId,
        simulations: Number(form.simulations),
        trades_per_simulation: Number(form.trades_per_simulation),
        risk_percent: form.risk_percent ? Number(form.risk_percent) : null,
        starting_balance: form.starting_balance ? Number(form.starting_balance) : null,
      });
      setResult(data);
    } catch (requestError) {
      setError(apiError(requestError));
    } finally {
      setLoading(false);
    }
  };

  const chartData = useMemo(() => {
    if (!result) return [];
    const series = result.percentiles;
    const length = series[0].values.length;
    const rows = [];
    for (let index = 0; index < length; index += 1) {
      const row = { step: index };
      series.forEach((item) => {
        row[`p${item.p}`] = item.values[index];
      });
      result.sample_paths.slice(0, 24).forEach((path, pathIndex) => {
        row[`s${pathIndex}`] = path[index];
      });
      rows.push(row);
    }
    return rows;
  }, [result]);

  const currency = account?.currency || "USD";

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="stochastic engine"
        title="Monte Carlo Simulator"
        description="Resample your real R-multiples thousands of times to see the range of futures your risk profile can produce."
      />

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card>
          <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Simulation parameters</p>
          <form onSubmit={run} className="mt-4 space-y-3">
            <Field label="Simulations" hint="How many alternate futures">
              <input className="field" type="number" min="100" max="20000" step="100" value={form.simulations} onChange={update("simulations")} />
            </Field>
            <Field label="Trades per future" hint="Trading horizon">
              <input className="field" type="number" min="10" max="1000" step="10" value={form.trades_per_simulation} onChange={update("trades_per_simulation")} />
            </Field>
            <Field label="Risk per trade %" hint={`Defaults to account rule (${account?.max_risk_percent ?? 1}%)`}>
              <input className="field" type="number" step="0.1" min="0.1" max="20" value={form.risk_percent} onChange={update("risk_percent")} placeholder={String(account?.max_risk_percent ?? 1)} />
            </Field>
            <Field label="Starting balance" hint="Defaults to current account balance">
              <input className="field" type="number" step="any" value={form.starting_balance} onChange={update("starting_balance")} placeholder={String(account?.balance ?? 10000)} />
            </Field>
            <ErrorNote message={error} />
            <button className="btn-primary w-full" disabled={loading}>
              <Play className="h-4 w-4" />
              {loading ? "Simulating…" : "Run simulation"}
            </button>
          </form>

          <div className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-[10px] leading-relaxed text-slate-600">
            Model: each trade multiplies equity by (1 + R × risk). Trades are drawn with replacement from
            your closed trades that have a stop loss. Requires at least 10 such trades.
          </div>
        </Card>

        <div className="space-y-4">
          {!result ? (
            <Empty
              title="No simulation yet"
              description="Run the engine to generate percentile bands, risk of ruin and drawdown statistics."
              action={<Dices className="h-6 w-6 text-neon-400/60" />}
            />
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Stat
                  label="Median final"
                  value={money(result.median_final, currency)}
                  sub={`${result.median_return_percent > 0 ? "+" : ""}${number(result.median_return_percent, 1)}% return`}
                  tone="neon"
                />
                <Stat
                  label="Prob. of profit"
                  value={percent(result.prob_profit * 100)}
                  sub={`${result.simulations} paths · ${result.trades_per_simulation} trades`}
                  tone="profit"
                />
                <Stat
                  label="Risk of ruin"
                  value={percent(result.ruin_probability * 100)}
                  sub="equity below 50% at any point"
                  tone={result.ruin_probability > 0.05 ? "loss" : "profit"}
                />
                <Stat
                  label="Median max DD"
                  value={percent(result.median_max_drawdown)}
                  sub={`worst ${number(result.worst_max_drawdown, 1)}%`}
                  tone="loss"
                />
              </div>

              <Card>
                <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Equity fan</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Percentile bands p5 → p95 with 24 sampled futures. Sample size {result.sample_size} trades ·
                      avg {result.avg_r}R · win {result.win_rate}%.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3 font-mono text-[10px] text-slate-500">
                    <span className="flex items-center gap-1"><span className="h-0.5 w-4 bg-neon-400" /> median</span>
                    <span className="flex items-center gap-1"><span className="h-0.5 w-4 bg-profit" /> p95</span>
                    <span className="flex items-center gap-1"><span className="h-0.5 w-4 bg-loss" /> p5</span>
                  </div>
                </div>
                <div className="h-[360px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 6, right: 8, left: -6, bottom: 0 }}>
                      <CartesianGrid vertical={false} />
                      <XAxis dataKey="step" tickLine={false} axisLine={false} minTickGap={30} />
                      <YAxis tickLine={false} axisLine={false} domain={["auto", "auto"]} tickFormatter={(value) => `${Math.round(value / 100) / 10}k`} />
                      <Tooltip formatter={(value) => money(value, currency)} labelFormatter={(value) => `Trade #${value}`} />
                      {Array.from({ length: Math.min(result.sample_paths.length, 24) }).map((_, index) => (
                        <Line
                          key={`s${index}`}
                          type="linear"
                          dataKey={`s${index}`}
                          stroke="#64748b"
                          strokeWidth={0.5}
                          strokeOpacity={0.28}
                          dot={false}
                          isAnimationActive={false}
                        />
                      ))}
                      <Line type="linear" dataKey="p95" stroke="#34f5a1" strokeWidth={1.5} dot={false} strokeDasharray="4 4" />
                      <Line type="linear" dataKey="p75" stroke="#7df9ff" strokeWidth={0.8} dot={false} strokeOpacity={0.5} />
                      <Line type="linear" dataKey="p50" stroke="#38e8ff" strokeWidth={2.2} dot={false} />
                      <Line type="linear" dataKey="p25" stroke="#7df9ff" strokeWidth={0.8} dot={false} strokeOpacity={0.5} />
                      <Line type="linear" dataKey="p5" stroke="#ff5c7a" strokeWidth={1.5} dot={false} strokeDasharray="4 4" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  ["5th percentile", result.p5_final],
                  ["95th percentile", result.p95_final],
                  ["Worst future", result.worst_final],
                  ["Best future", result.best_final],
                ].map(([label, value]) => (
                  <Card key={label} className="p-4">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">{label}</p>
                    <p className={clsx("mt-1 font-mono text-lg", value >= result.starting_balance ? "text-profit" : "text-loss")}>
                      {money(value, currency)}
                    </p>
                  </Card>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
