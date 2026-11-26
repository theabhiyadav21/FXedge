import clsx from "clsx";
import { BrainCircuit, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge, Card, Empty, ErrorNote, PageHeader, Spinner, Tabs } from "../components/ui";
import { useAccounts } from "../context/AccountContext";
import api, { apiError } from "../lib/api";
import { dateTime, isoInput, money, rMultiple, signedMoney, toneForValue } from "../lib/format";

const SESSIONS = ["asian", "london", "newyork", "sydney"];
const EMOTIONS = ["confident", "neutral", "fearful", "greedy", "fomo", "revenge"];

const emptyForm = {
  symbol: "EURUSD",
  direction: "long",
  entry_price: "",
  stop_loss: "",
  take_profit: "",
  exit_price: "",
  lot_size: "0.10",
  status: "open",
  session: "london",
  emotion: "confident",
  strategy_id: "",
  notes: "",
  tags: "",
  opened_at: isoInput(),
  closed_at: isoInput(),
  pnl: "",
};

export default function Journal() {
  const { account, selectedId } = useAccounts();
  const [trades, setTrades] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [strategies, setStrategies] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [closing, setClosing] = useState(null);
  const [closePrice, setClosePrice] = useState("");
  const [prediction, setPrediction] = useState(null);
  const [predicting, setPredicting] = useState(false);

  const load = useCallback(
    async (offset = 0) => {
      if (!selectedId) return;
      setLoading(true);
      try {
        const params = { account_id: selectedId, limit: 60, offset };
        if (statusFilter !== "all") params.status = statusFilter;
        if (search.trim()) params.search = search.trim();
        const { data } = await api.get("/trades", { params });
        setTrades((current) => (offset === 0 ? data.items : [...current, ...data.items]));
        setTotal(data.total);
      } finally {
        setLoading(false);
      }
    },
    [selectedId, statusFilter, search]
  );

  useEffect(() => {
    const timer = setTimeout(() => load(0), search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  useEffect(() => {
    api.get("/strategies").then((response) => setStrategies(response.data)).catch(() => {});
  }, []);

  const strategyName = useMemo(() => {
    const map = {};
    strategies.forEach((item) => {
      map[item.id] = item.name;
    });
    return map;
  }, [strategies]);

  const openNew = () => {
    setEditing(null);
    setForm({ ...emptyForm, opened_at: isoInput(), closed_at: isoInput() });
    setPrediction(null);
    setError("");
    setFormOpen(true);
  };

  const openEdit = (trade) => {
    setEditing(trade);
    setForm({
      symbol: trade.symbol,
      direction: trade.direction,
      entry_price: String(trade.entry_price),
      stop_loss: trade.stop_loss ? String(trade.stop_loss) : "",
      take_profit: trade.take_profit ? String(trade.take_profit) : "",
      exit_price: trade.exit_price ? String(trade.exit_price) : "",
      lot_size: String(trade.lot_size),
      status: trade.status,
      session: trade.session || "london",
      emotion: trade.emotion || "neutral",
      strategy_id: trade.strategy_id ? String(trade.strategy_id) : "",
      notes: trade.notes || "",
      tags: trade.tags || "",
      opened_at: isoInput(trade.opened_at),
      closed_at: isoInput(trade.closed_at || trade.opened_at),
      pnl: trade.pnl !== null && trade.pnl !== undefined ? String(trade.pnl) : "",
    });
    setPrediction(null);
    setError("");
    setFormOpen(true);
  };

  const update = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const plannedRr = useMemo(() => {
    const entry = Number(form.entry_price);
    const stop = Number(form.stop_loss);
    const target = Number(form.take_profit);
    if (!entry || !stop || !target) return null;
    const risk = Math.abs(entry - stop);
    const reward = form.direction === "long" ? target - entry : entry - target;
    if (!risk || reward <= 0) return null;
    return Number((reward / risk).toFixed(2));
  }, [form.entry_price, form.stop_loss, form.take_profit, form.direction]);

  const predict = async () => {
    setPredicting(true);
    setPrediction(null);
    try {
      const opened = form.opened_at ? new Date(form.opened_at) : new Date();
      const { data } = await api.post("/ml/predict-win", {
        symbol: form.symbol || "EURUSD",
        direction: form.direction,
        lot_size: Number(form.lot_size) || 0.1,
        planned_rr: plannedRr || 2,
        session: form.session,
        emotion: form.emotion,
        hour_of_day: opened.getHours(),
        day_of_week: (opened.getDay() + 6) % 7,
      });
      setPrediction(data);
    } catch (requestError) {
      setPrediction({ error: apiError(requestError) });
    } finally {
      setPredicting(false);
    }
  };

  const save = async (event) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    const payload = {
      account_id: account.id,
      strategy_id: form.strategy_id ? Number(form.strategy_id) : null,
      symbol: form.symbol.trim().toUpperCase(),
      direction: form.direction,
      entry_price: Number(form.entry_price),
      stop_loss: form.stop_loss ? Number(form.stop_loss) : null,
      take_profit: form.take_profit ? Number(form.take_profit) : null,
      exit_price: form.exit_price ? Number(form.exit_price) : null,
      lot_size: Number(form.lot_size),
      status: form.status,
      session: form.session,
      emotion: form.emotion,
      notes: form.notes || null,
      tags: form.tags || null,
      opened_at: form.opened_at ? new Date(form.opened_at).toISOString() : null,
      closed_at: form.status === "closed" ? new Date(form.closed_at).toISOString() : null,
      pnl: form.pnl === "" ? null : Number(form.pnl),
    };
    try {
      if (editing) {
        await api.patch(`/trades/${editing.id}`, payload);
      } else {
        await api.post("/trades", payload);
      }
      setFormOpen(false);
      await load(0);
    } catch (requestError) {
      setError(apiError(requestError));
    } finally {
      setSaving(false);
    }
  };

  const submitClose = async (event) => {
    event.preventDefault();
    if (!closing) return;
    try {
      await api.post(`/trades/${closing.id}/close`, { exit_price: Number(closePrice) });
      setClosing(null);
      setClosePrice("");
      await load(0);
    } catch (requestError) {
      setError(apiError(requestError));
    }
  };

  const remove = async (trade) => {
    if (!window.confirm(`Delete ${trade.symbol} trade?`)) return;
    await api.delete(`/trades/${trade.id}`);
    load(0);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="execution log"
        title="Trade Journal"
        description="Every setup, every emotion, every R. This is the dataset your edge is built from."
        actions={<button onClick={openNew} className="btn-primary"><Plus className="h-4 w-4" /> Log trade</button>}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={statusFilter}
          onChange={setStatusFilter}
          items={[
            { value: "all", label: "All" },
            { value: "open", label: "Open" },
            { value: "closed", label: "Closed" },
          ]}
        />
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600" />
          <input
            className="field pl-9"
            placeholder="Search symbol, notes, tag…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>

      {loading && trades.length === 0 ? (
        <Spinner label="Loading trades" />
      ) : trades.length === 0 ? (
        <Empty
          title="No trades found"
          description="Log a trade manually or import a CSV from MT4/MT5."
          action={<button onClick={openNew} className="btn-primary"><Plus className="h-4 w-4" /> Log first trade</button>}
        />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-xs">
              <thead className="bg-white/[0.02]">
                <tr>
                  <th className="table-head px-4 py-3">Opened</th>
                  <th className="table-head px-4 py-3">Symbol</th>
                  <th className="table-head px-4 py-3">Side</th>
                  <th className="table-head px-4 py-3">Entry</th>
                  <th className="table-head px-4 py-3">Exit</th>
                  <th className="table-head px-4 py-3">Lots</th>
                  <th className="table-head px-4 py-3">Planned</th>
                  <th className="table-head px-4 py-3">R</th>
                  <th className="table-head px-4 py-3">P&L</th>
                  <th className="table-head px-4 py-3">Context</th>
                  <th className="table-head px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {trades.map((trade) => (
                  <tr key={trade.id} className="border-t border-white/[0.05] transition hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500">{dateTime(trade.opened_at)}</td>
                    <td className="px-4 py-3">
                      <p className="font-mono font-semibold text-slate-100">{trade.symbol}</p>
                      <p className="text-[10px] text-slate-600">{strategyName[trade.strategy_id] || "no strategy"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={trade.direction === "long" ? "profit" : "loss"}>{trade.direction}</Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-300">{trade.entry_price}</td>
                    <td className="px-4 py-3 font-mono text-slate-300">{trade.exit_price ?? "—"}</td>
                    <td className="px-4 py-3 font-mono text-slate-400">{trade.lot_size}</td>
                    <td className="px-4 py-3 font-mono text-slate-500">{trade.planned_rr ? `${trade.planned_rr}R` : "—"}</td>
                    <td className={clsx("px-4 py-3 font-mono font-medium", toneForValue(trade.r_multiple))}>{rMultiple(trade.r_multiple)}</td>
                    <td className={clsx("px-4 py-3 font-mono font-medium", toneForValue(trade.pnl))}>
                      {trade.pnl === null || trade.pnl === undefined ? "—" : signedMoney(trade.pnl, account?.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <span className="chip py-0.5">{trade.session || "—"}</span>
                        <span className="chip py-0.5">{trade.emotion || "—"}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {trade.status === "open" && (
                          <button
                            onClick={() => {
                              setClosing(trade);
                              setClosePrice(String(trade.take_profit || ""));
                            }}
                            className="rounded-lg border border-neon-400/30 bg-neon-400/10 px-2 py-1 text-[10px] font-medium text-neon-300 hover:bg-neon-400/20"
                          >
                            Close
                          </button>
                        )}
                        <button onClick={() => openEdit(trade)} className="rounded-lg border border-white/10 p-1.5 text-slate-500 hover:text-slate-200" title="Edit">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button onClick={() => remove(trade)} className="rounded-lg border border-white/10 p-1.5 text-slate-500 hover:border-loss/40 hover:text-loss" title="Delete">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-white/[0.06] px-4 py-3 text-[11px] text-slate-500">
            <span>Showing {trades.length} of {total} trades</span>
            {trades.length < total && (
              <button onClick={() => load(trades.length)} className="btn-ghost px-3 py-1.5 text-[11px]">
                Load more
              </button>
            )}
          </div>
        </Card>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
          <div className="mx-auto my-6 w-full max-w-3xl">
            <div className="panel p-5 sm:p-6">
              <div className="mb-5 flex items-start justify-between">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-neon-400/80">
                    {editing ? "edit execution" : "new execution"}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-white">
                    {editing ? `${editing.symbol} · ${editing.direction}` : "Log a trade"}
                  </h2>
                </div>
                <button onClick={() => setFormOpen(false)} className="text-slate-500 hover:text-white">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={save} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block">
                    <span className="label">Symbol</span>
                    <input className="field uppercase" value={form.symbol} onChange={update("symbol")} required />
                  </label>
                  <label className="block">
                    <span className="label">Direction</span>
                    <select className="field" value={form.direction} onChange={update("direction")}>
                      <option value="long">Long</option>
                      <option value="short">Short</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="label">Lot size</span>
                    <input className="field" type="number" step="0.01" min="0.01" value={form.lot_size} onChange={update("lot_size")} required />
                  </label>
                  <label className="block">
                    <span className="label">Entry price</span>
                    <input className="field" type="number" step="any" value={form.entry_price} onChange={update("entry_price")} required />
                  </label>
                  <label className="block">
                    <span className="label">Stop loss</span>
                    <input className="field" type="number" step="any" value={form.stop_loss} onChange={update("stop_loss")} />
                  </label>
                  <label className="block">
                    <span className="label">Take profit</span>
                    <input className="field" type="number" step="any" value={form.take_profit} onChange={update("take_profit")} />
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block">
                    <span className="label">Status</span>
                    <select className="field" value={form.status} onChange={update("status")}>
                      <option value="open">Open</option>
                      <option value="closed">Closed</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="label">Exit price</span>
                    <input className="field" type="number" step="any" value={form.exit_price} onChange={update("exit_price")} disabled={form.status === "open"} />
                  </label>
                  <label className="block">
                    <span className="label">Net P&L override</span>
                    <input className="field" type="number" step="any" value={form.pnl} onChange={update("pnl")} placeholder="auto" />
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="label">Session</span>
                    <select className="field" value={form.session} onChange={update("session")}>
                      {SESSIONS.map((item) => <option key={item} value={item}>{item}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="label">Emotion</span>
                    <select className="field" value={form.emotion} onChange={update("emotion")}>
                      {EMOTIONS.map((item) => <option key={item} value={item}>{item}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="label">Opened at</span>
                    <input className="field" type="datetime-local" value={form.opened_at} onChange={update("opened_at")} />
                  </label>
                  <label className="block">
                    <span className="label">Closed at</span>
                    <input className="field" type="datetime-local" value={form.closed_at} onChange={update("closed_at")} disabled={form.status === "open"} />
                  </label>
                  <label className="block">
                    <span className="label">Strategy</span>
                    <select className="field" value={form.strategy_id} onChange={update("strategy_id")}>
                      <option value="">Unassigned</option>
                      {strategies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="label">Tags</span>
                    <input className="field" value={form.tags} onChange={update("tags")} placeholder="A+, reversal" />
                  </label>
                </div>

                <label className="block">
                  <span className="label">Notes</span>
                  <textarea className="field min-h-[76px]" value={form.notes} onChange={update("notes")} placeholder="Why did you take this trade?" />
                </label>

                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <button type="button" onClick={predict} className="btn-ghost text-xs" disabled={predicting}>
                    <BrainCircuit className="h-4 w-4 text-neon-300" />
                    {predicting ? "Scoring…" : "Predict win %"}
                  </button>
                  {plannedRr && <span className="chip">planned {plannedRr}R</span>}
                  {prediction?.error && <span className="text-[11px] text-amber-300">{prediction.error}</span>}
                  {prediction && !prediction.error && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={prediction.probability >= 0.5 ? "profit" : "warning"}>
                        {(prediction.probability * 100).toFixed(1)}% win
                      </Badge>
                      <span className="text-[11px] capitalize text-slate-400">{prediction.verdict}</span>
                      <span className="text-[10px] text-slate-600">ML estimate from your history — not a guarantee.</span>
                    </div>
                  )}
                </div>

                <ErrorNote message={error} />

                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setFormOpen(false)} className="btn-ghost">Cancel</button>
                  <button type="submit" className="btn-primary" disabled={saving}>
                    {saving ? "Saving…" : editing ? "Update trade" : "Save trade"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {closing && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm">
          <form onSubmit={submitClose} className="panel w-full max-w-sm p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-neon-400/80">close position</p>
            <h3 className="mt-1 font-display text-lg font-semibold text-white">
              {closing.symbol} · {closing.direction}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Entry {closing.entry_price} · stop {closing.stop_loss ?? "—"} · P&L is calculated automatically.
            </p>
            <label className="mt-4 block">
              <span className="label">Exit price</span>
              <input className="field" type="number" step="any" value={closePrice} onChange={(event) => setClosePrice(event.target.value)} required autoFocus />
            </label>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setClosing(null)}>Cancel</button>
              <button type="submit" className="btn-primary">Close trade</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
