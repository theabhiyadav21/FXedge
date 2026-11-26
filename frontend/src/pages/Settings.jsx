import clsx from "clsx";
import { Check, Copy, Globe, Plus, Save, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge, Card, ErrorNote, Field, PageHeader } from "../components/ui";
import { useAccounts } from "../context/AccountContext";
import { useAuth } from "../context/AuthContext";
import api, { apiError } from "../lib/api";
import { money } from "../lib/format";

function AccountRow({ account, onSaved, onDeleted, isSelected, onSelect }) {
  const [form, setForm] = useState({
    name: account.name,
    broker: account.broker || "",
    starting_balance: String(account.starting_balance),
    max_risk_percent: String(account.max_risk_percent),
    max_daily_loss_percent: String(account.max_daily_loss_percent),
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  const update = (key) => (event) => {
    setForm({ ...form, [key]: event.target.value });
    setSaved(false);
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await api.patch(`/accounts/${account.id}`, {
        name: form.name,
        broker: form.broker || null,
        starting_balance: Number(form.starting_balance),
        max_risk_percent: Number(form.max_risk_percent),
        max_daily_loss_percent: Number(form.max_daily_loss_percent),
      });
      setSaved(true);
      onSaved();
    } catch (requestError) {
      setError(apiError(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={clsx("rounded-xl border p-4 transition", isSelected ? "border-neon-400/30 bg-neon-400/[0.04]" : "border-white/[0.07] bg-white/[0.02]")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <p className="font-display text-sm font-medium text-white">{account.name}</p>
          {account.is_default && <Badge tone="neon">default</Badge>}
          {isSelected && <Badge>active</Badge>}
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-slate-400">{money(account.balance, account.currency)}</span>
          <button onClick={() => onSelect(account.id)} className="text-[10px] uppercase tracking-wider text-neon-400 hover:text-neon-300">
            select
          </button>
          <button onClick={() => onDeleted(account)} className="text-slate-600 hover:text-loss">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Name"><input className="field" value={form.name} onChange={update("name")} /></Field>
        <Field label="Broker"><input className="field" value={form.broker} onChange={update("broker")} /></Field>
        <Field label="Start balance"><input className="field" type="number" step="any" value={form.starting_balance} onChange={update("starting_balance")} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Risk %"><input className="field" type="number" step="0.1" value={form.max_risk_percent} onChange={update("max_risk_percent")} /></Field>
          <Field label="Daily loss %"><input className="field" type="number" step="0.1" value={form.max_daily_loss_percent} onChange={update("max_daily_loss_percent")} /></Field>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <ErrorNote message={error} />
        <button onClick={save} className="btn-ghost px-3 py-1.5 text-[11px]" disabled={saving}>
          {saved ? <Check className="h-3.5 w-3.5 text-profit" /> : <Save className="h-3.5 w-3.5" />}
          {saving ? "Saving…" : saved ? "Saved" : "Save"}
        </button>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const { user, updateUser } = useAuth();
  const { accounts, refresh, selectedId, selectAccount } = useAccounts();
  const [profile, setProfile] = useState({
    full_name: user.full_name || "",
    bio: user.bio || "",
    is_public: user.is_public,
  });
  const [profileState, setProfileState] = useState("idle");
  const [profileError, setProfileError] = useState("");
  const [copied, setCopied] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newAccount, setNewAccount] = useState({ name: "", broker: "Manual", starting_balance: "5000", max_risk_percent: "1", max_daily_loss_percent: "5" });
  const [accountError, setAccountError] = useState("");

  const publicUrl = `${window.location.origin}/u/${user.username}`;

  const saveProfile = async (event) => {
    event.preventDefault();
    setProfileError("");
    setProfileState("saving");
    try {
      const { data } = await api.patch("/auth/me", {
        full_name: profile.full_name || null,
        bio: profile.bio || null,
        is_public: profile.is_public,
      });
      updateUser(data);
      setProfileState("saved");
    } catch (requestError) {
      setProfileError(apiError(requestError));
      setProfileState("idle");
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const addAccount = async (event) => {
    event.preventDefault();
    setAccountError("");
    try {
      const { data } = await api.post("/accounts", {
        name: newAccount.name,
        broker: newAccount.broker || null,
        starting_balance: Number(newAccount.starting_balance),
        max_risk_percent: Number(newAccount.max_risk_percent),
        max_daily_loss_percent: Number(newAccount.max_daily_loss_percent),
        is_default: accounts.length === 0,
      });
      setAdding(false);
      setNewAccount({ name: "", broker: "Manual", starting_balance: "5000", max_risk_percent: "1", max_daily_loss_percent: "5" });
      await refresh();
      selectAccount(data.id);
    } catch (requestError) {
      setAccountError(apiError(requestError));
    }
  };

  const deleteAccount = async (account) => {
    if (!window.confirm(`Delete account "${account.name}" and all of its trades?`)) return;
    try {
      await api.delete(`/accounts/${account.id}`);
      await refresh();
    } catch (requestError) {
      setAccountError(apiError(requestError));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="control room"
        title="Settings"
        description="Identity, risk rules and the accounts feeding your analytics."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Trader profile</p>
          <form onSubmit={saveProfile} className="mt-4 space-y-3">
            <Field label="Username" hint="Used in your public profile URL">
              <input className="field" value={`@${user.username}`} disabled />
            </Field>
            <Field label="Display name">
              <input className="field" value={profile.full_name} onChange={(event) => setProfile({ ...profile, full_name: event.target.value })} />
            </Field>
            <Field label="Bio">
              <textarea className="field min-h-[92px]" value={profile.bio} onChange={(event) => setProfile({ ...profile, bio: event.target.value })} placeholder="Your approach, markets, risk philosophy…" />
            </Field>
            <div className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5">
              <div>
                <p className="text-xs text-slate-300">Public performance profile</p>
                <p className="text-[10px] text-slate-500">Anyone with the link can see your stats.</p>
              </div>
              <button
                type="button"
                onClick={() => setProfile({ ...profile, is_public: !profile.is_public })}
                className={clsx("relative h-6 w-11 rounded-full transition", profile.is_public ? "bg-neon-400" : "bg-white/10")}
              >
                <span className={clsx("absolute top-0.5 h-5 w-5 rounded-full bg-ink-950 transition-all", profile.is_public ? "left-[22px]" : "left-0.5")} />
              </button>
            </div>
            <ErrorNote message={profileError} />
            <button type="submit" className="btn-primary w-full" disabled={profileState === "saving"}>
              {profileState === "saving" ? "Saving…" : profileState === "saved" ? "Profile saved" : "Save profile"}
            </button>
          </form>
        </Card>

        <div className="space-y-4">
          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Public profile</p>
                <p className="mt-1 text-xs text-slate-500">
                  {user.is_public ? "Live — share your verified track record." : "Private — enable it in the profile form."}
                </p>
              </div>
              <Globe className={clsx("h-5 w-5", user.is_public ? "text-neon-300" : "text-slate-600")} />
            </div>
            <div className="mt-3 flex items-center gap-2">
              <input className="field flex-1 text-[11px]" value={publicUrl} readOnly />
              <button onClick={copyLink} className="btn-ghost px-3" title="Copy link">
                {copied ? <Check className="h-4 w-4 text-profit" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </Card>

          <Card>
            <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Guardrail defaults</p>
            <p className="mt-1 text-xs text-slate-500">
              Each account carries its own limits, enforced by the risk engine on every dashboard load.
            </p>
            <div className="mt-3 space-y-2 text-[11px]">
              {[
                ["Daily loss budget", "Equity × max daily loss %"],
                ["Per trade risk", "Open risk must stay under max risk %"],
                ["Open exposure", "Total open risk flagged above 3× per-trade limit"],
                ["Status", "ok → watch → locked when the daily budget is spent"],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-3 border-b border-white/[0.04] pb-2 last:border-0">
                  <span className="text-slate-500">{label}</span>
                  <span className="text-right font-mono text-[10px] text-slate-400">{value}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Trading accounts</p>
            <p className="mt-1 text-xs text-slate-500">Every account keeps its own balance, limits and journal.</p>
          </div>
          <button onClick={() => setAdding((value) => !value)} className="btn-ghost px-3 py-1.5 text-[11px]">
            <Plus className="h-3.5 w-3.5" /> Add account
          </button>
        </div>

        {adding && (
          <form onSubmit={addAccount} className="mb-4 grid gap-3 rounded-xl border border-neon-400/20 bg-neon-400/[0.03] p-3 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="Name"><input className="field" value={newAccount.name} onChange={(event) => setNewAccount({ ...newAccount, name: event.target.value })} required /></Field>
            <Field label="Broker"><input className="field" value={newAccount.broker} onChange={(event) => setNewAccount({ ...newAccount, broker: event.target.value })} /></Field>
            <Field label="Balance"><input className="field" type="number" step="any" value={newAccount.starting_balance} onChange={(event) => setNewAccount({ ...newAccount, starting_balance: event.target.value })} /></Field>
            <Field label="Risk %"><input className="field" type="number" step="0.1" value={newAccount.max_risk_percent} onChange={(event) => setNewAccount({ ...newAccount, max_risk_percent: event.target.value })} /></Field>
            <div className="flex items-end">
              <button className="btn-primary w-full">Create</button>
            </div>
            {accountError && <div className="sm:col-span-2 lg:col-span-5"><ErrorNote message={accountError} /></div>}
          </form>
        )}

        <div className="space-y-3">
          {accounts.map((account) => (
            <AccountRow
              key={account.id}
              account={account}
              isSelected={account.id === selectedId}
              onSelect={selectAccount}
              onSaved={refresh}
              onDeleted={deleteAccount}
            />
          ))}
        </div>
      </Card>
    </div>
  );
}
