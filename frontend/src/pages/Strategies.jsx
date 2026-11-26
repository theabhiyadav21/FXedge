import clsx from "clsx";
import { Crosshair, Plus, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Card, Empty, ErrorNote, PageHeader, Spinner } from "../components/ui";
import api, { apiError } from "../lib/api";
import { money, percent, signedMoney, toneForValue } from "../lib/format";

export default function Strategies() {
  const [strategies, setStrategies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/strategies");
      setStrategies(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (event) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await api.post("/strategies", { name: form.name, description: form.description || null });
      setForm({ name: "", description: "" });
      setOpen(false);
      await load();
    } catch (requestError) {
      setError(apiError(requestError));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (strategy) => {
    if (!window.confirm(`Delete playbook "${strategy.name}"? Trades stay, assignment is cleared.`)) return;
    await api.delete(`/strategies/${strategy.id}`);
    load();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="playbooks"
        title="Strategies"
        description="Define the rulesets you trade. Every trade can then be attributed to a playbook and graded."
        actions={<button onClick={() => setOpen(true)} className="btn-primary"><Plus className="h-4 w-4" /> New playbook</button>}
      />

      {loading ? (
        <Spinner label="Loading playbooks" />
      ) : strategies.length === 0 ? (
        <Empty
          title="No playbooks yet"
          description="Create your first strategy so the analytics can attribute P&L to a ruleset."
          action={<button onClick={() => setOpen(true)} className="btn-primary"><Plus className="h-4 w-4" /> New playbook</button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {strategies.map((strategy) => (
            <Card key={strategy.id} hover className="flex flex-col">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-white/[0.03]">
                    <Crosshair className="h-4 w-4 text-neon-300" strokeWidth={1.8} />
                  </span>
                  <p className="font-display text-sm font-medium text-white">{strategy.name}</p>
                </div>
                <button onClick={() => remove(strategy)} className="text-slate-600 transition hover:text-loss">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-3 line-clamp-3 min-h-[42px] text-xs leading-relaxed text-slate-500">
                {strategy.description || "No description provided."}
              </p>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-3 font-mono text-[11px]">
                <div>
                  <p className="text-[9px] uppercase tracking-[0.14em] text-slate-600">Trades</p>
                  <p className="mt-0.5 text-slate-200">{strategy.trades}</p>
                </div>
                <div>
                  <p className="text-[9px] uppercase tracking-[0.14em] text-slate-600">Win rate</p>
                  <p className="mt-0.5 text-slate-200">{percent(strategy.win_rate, 0)}</p>
                </div>
                <div>
                  <p className="text-[9px] uppercase tracking-[0.14em] text-slate-600">Net P&L</p>
                  <p className={clsx("mt-0.5", toneForValue(strategy.net_pnl))}>{signedMoney(strategy.net_pnl)}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm">
          <form onSubmit={save} className="panel w-full max-w-md p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-neon-400/80">new playbook</p>
                <h3 className="mt-1 font-display text-lg font-semibold text-white">Define a strategy</h3>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="text-slate-500 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <label className="mt-4 block">
              <span className="label">Name</span>
              <input className="field" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
            </label>
            <label className="mt-3 block">
              <span className="label">Rules</span>
              <textarea
                className="field min-h-[100px]"
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                placeholder="Entry criteria, invalidation, targets…"
              />
            </label>
            <div className="mt-3"><ErrorNote message={error} /></div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={saving}>{saving ? "Saving…" : "Create"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
