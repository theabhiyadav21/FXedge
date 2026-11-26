import { useState } from "react";
import { Card, ErrorNote, Field, PageHeader, Tabs } from "../components/ui";
import { useAccounts } from "../context/AccountContext";
import api, { apiError } from "../lib/api";
import { money, number, percent } from "../lib/format";

function Result({ rows, accent }) {
  return (
    <div className="space-y-2.5">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center justify-between border-b border-white/[0.05] pb-2 last:border-0 last:pb-0">
          <span className="text-xs text-slate-500">{row.label}</span>
          <span className={`font-mono text-sm font-medium ${row.tone || accent || "text-slate-100"}`}>{row.value}</span>
        </div>
      ))}
    </div>
  );
}

function Panel({ title, subtitle, children, result }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
      <Card>
        <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">{title}</p>
        <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
        <div className="mt-4">{children}</div>
      </Card>
      <Card className="bg-neon-400/[0.03]">
        <p className="mb-3 text-[10px] uppercase tracking-[0.24em] text-neon-400/80">Output</p>
        {result || <p className="py-8 text-center text-xs text-slate-600">Fill the inputs and calculate.</p>}
      </Card>
    </div>
  );
}

function PositionSize({ balance }) {
  const [form, setForm] = useState({ balance: String(balance || 10000), risk_percent: "1", entry_price: "1.0850", stop_price: "1.0820", pip_value_per_lot: "10" });
  const [pipSize, setPipSize] = useState("0.0001");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const update = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const run = async (event) => {
    event.preventDefault();
    setError("");
    try {
      const { data } = await api.post("/calc/position-size", {
        balance: Number(form.balance),
        risk_percent: Number(form.risk_percent),
        entry_price: Number(form.entry_price),
        stop_price: Number(form.stop_price),
        pip_size: Number(pipSize),
        pip_value_per_lot: Number(form.pip_value_per_lot),
      });
      if (data.error) setError(data.error);
      setResult(data);
    } catch (requestError) {
      setError(apiError(requestError));
    }
  };

  return (
    <Panel
      title="position size"
      subtitle="Risk a fixed percentage of equity, never a fixed lot."
      result={result && <Result rows={[
        { label: "Risk amount", value: money(result.risk_amount) },
        { label: "Stop distance", value: `${result.stop_pips} pips` },
        { label: "Lot size", value: result.lots, tone: "text-neon-300" },
        { label: "Units", value: number(result.units, 0) },
        { label: "Actual risk", value: money(result.actual_risk) },
        { label: "Risk of equity", value: percent(result.actual_risk_percent) },
      ]} />}
    >
      <form onSubmit={run} className="grid gap-3 sm:grid-cols-2">
        <Field label="Account balance"><input className="field" type="number" step="any" value={form.balance} onChange={update("balance")} /></Field>
        <Field label="Risk %"><input className="field" type="number" step="0.1" value={form.risk_percent} onChange={update("risk_percent")} /></Field>
        <Field label="Entry"><input className="field" type="number" step="any" value={form.entry_price} onChange={update("entry_price")} /></Field>
        <Field label="Stop"><input className="field" type="number" step="any" value={form.stop_price} onChange={update("stop_price")} /></Field>
        <Field label="Pip size">
          <select className="field" value={pipSize} onChange={(event) => setPipSize(event.target.value)}>
            <option value="0.0001">0.0001 · FX</option>
            <option value="0.01">0.01 · JPY / indices</option>
            <option value="0.1">0.1 · Gold</option>
          </select>
        </Field>
        <Field label="Pip value / lot"><input className="field" type="number" step="any" value={form.pip_value_per_lot} onChange={update("pip_value_per_lot")} /></Field>
        <div className="sm:col-span-2"><ErrorNote message={error} /></div>
        <button className="btn-primary sm:col-span-2">Calculate position</button>
      </form>
    </Panel>
  );
}

function RiskReward() {
  const [form, setForm] = useState({ entry_price: "1.0850", stop_price: "1.0820", target_price: "1.0910", direction: "long" });
  const [result, setResult] = useState(null);
  const update = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const run = async (event) => {
    event.preventDefault();
    const { data } = await api.post("/calc/risk-reward", {
      entry_price: Number(form.entry_price),
      stop_price: Number(form.stop_price),
      target_price: Number(form.target_price),
      direction: form.direction,
    });
    setResult(data);
  };

  return (
    <Panel
      title="risk : reward"
      subtitle="Know the win rate your setup needs before you enter."
      result={result && <Result rows={[
        { label: "Risk", value: result.risk_distance },
        { label: "Reward", value: result.reward_distance },
        { label: "R:R ratio", value: `1 : ${result.ratio}`, tone: "text-neon-300" },
        { label: "Breakeven win rate", value: percent(result.breakeven_win_rate) },
        { label: "Stop valid", value: result.stop_valid ? "yes" : "no", tone: result.stop_valid ? "text-profit" : "text-loss" },
        { label: "Target valid", value: result.target_valid ? "yes" : "no", tone: result.target_valid ? "text-profit" : "text-loss" },
        { label: "Verdict", value: result.verdict },
      ]} />}
    >
      <form onSubmit={run} className="grid gap-3 sm:grid-cols-2">
        <Field label="Entry"><input className="field" type="number" step="any" value={form.entry_price} onChange={update("entry_price")} /></Field>
        <Field label="Stop"><input className="field" type="number" step="any" value={form.stop_price} onChange={update("stop_price")} /></Field>
        <Field label="Target"><input className="field" type="number" step="any" value={form.target_price} onChange={update("target_price")} /></Field>
        <Field label="Direction">
          <select className="field" value={form.direction} onChange={update("direction")}>
            <option value="long">Long</option>
            <option value="short">Short</option>
          </select>
        </Field>
        <button className="btn-primary sm:col-span-2">Evaluate setup</button>
      </form>
    </Panel>
  );
}

function Breakeven() {
  const [form, setForm] = useState({ entry_price: "1.0850", spread_pips: "1.2", commission_per_lot: "0", lot_size: "0.5", pip_size: "0.0001" });
  const [direction, setDirection] = useState("long");
  const [result, setResult] = useState(null);
  const update = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const run = async (event) => {
    event.preventDefault();
    const { data } = await api.post("/calc/breakeven", {
      entry_price: Number(form.entry_price),
      direction,
      spread_pips: Number(form.spread_pips),
      commission_per_lot: Number(form.commission_per_lot),
      lot_size: Number(form.lot_size),
      pip_size: Number(form.pip_size),
    });
    setResult(data);
  };

  return (
    <Panel
      title="breakeven"
      subtitle="Where price must reach just to recover spread and commission."
      result={result && <Result rows={[
        { label: "Breakeven price", value: result.breakeven_price, tone: "text-neon-300" },
        { label: "Cost in pips", value: `${result.cost_pips} pips` },
        { label: "Total cost", value: money(result.cost_money) },
        { label: "Spread cost", value: money(result.spread_cost) },
        { label: "Commission cost", value: money(result.commission_cost) },
      ]} />}
    >
      <form onSubmit={run} className="grid gap-3 sm:grid-cols-2">
        <Field label="Entry"><input className="field" type="number" step="any" value={form.entry_price} onChange={update("entry_price")} /></Field>
        <Field label="Direction">
          <select className="field" value={direction} onChange={(event) => setDirection(event.target.value)}>
            <option value="long">Long</option>
            <option value="short">Short</option>
          </select>
        </Field>
        <Field label="Spread (pips)"><input className="field" type="number" step="0.1" value={form.spread_pips} onChange={update("spread_pips")} /></Field>
        <Field label="Commission / lot"><input className="field" type="number" step="any" value={form.commission_per_lot} onChange={update("commission_per_lot")} /></Field>
        <Field label="Lot size"><input className="field" type="number" step="0.01" value={form.lot_size} onChange={update("lot_size")} /></Field>
        <Field label="Pip size">
          <select className="field" value={form.pip_size} onChange={update("pip_size")}>
            <option value="0.0001">0.0001</option>
            <option value="0.01">0.01</option>
            <option value="0.1">0.1</option>
          </select>
        </Field>
        <button className="btn-primary sm:col-span-2">Find breakeven</button>
      </form>
    </Panel>
  );
}

function Expectancy() {
  const [form, setForm] = useState({ win_rate: "45", avg_win_r: "2.4", avg_loss_r: "1" });
  const [result, setResult] = useState(null);
  const [kelly, setKelly] = useState(null);
  const update = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const run = async (event) => {
    event.preventDefault();
    const body = { win_rate: Number(form.win_rate), avg_win_r: Number(form.avg_win_r), avg_loss_r: Number(form.avg_loss_r) };
    const [expectancyResponse, kellyResponse] = await Promise.all([
      api.post("/calc/expectancy", body),
      api.post("/calc/kelly", body),
    ]);
    setResult(expectancyResponse.data);
    setKelly(kellyResponse.data);
  };

  return (
    <Panel
      title="expectancy & kelly"
      subtitle="The only two formulas that decide if your system survives."
      result={
        result && (
          <div className="space-y-4">
            <Result rows={[
              { label: "Expectancy", value: `${number(result.expectancy_r, 3)}R`, tone: result.expectancy_r > 0 ? "text-profit" : "text-loss" },
              { label: "Per 100 trades", value: `${number(result.expectancy_per_100_trades, 1)}R` },
              { label: "Breakeven win rate", value: percent(result.breakeven_win_rate) },
              { label: "Edge margin", value: `${number(result.edge_percent, 1)} pts` },
              { label: "Status", value: result.status, tone: result.status === "profitable" ? "text-profit" : "text-loss" },
            ]} />
            {kelly && (
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-slate-500">Kelly sizing</p>
                <Result rows={[
                  { label: "Full Kelly", value: percent(kelly.kelly_percent) },
                  { label: "Half Kelly", value: percent(kelly.half_kelly_percent) },
                  { label: "Recommended risk", value: percent(kelly.recommended_risk_percent), tone: "text-neon-300" },
                ]} />
                <p className="mt-2 text-[10px] leading-relaxed text-slate-600">{kelly.note}</p>
              </div>
            )}
          </div>
        )
      }
    >
      <form onSubmit={run} className="grid gap-3">
        <Field label="Win rate %" hint="Share of trades that end positive"><input className="field" type="number" step="0.5" value={form.win_rate} onChange={update("win_rate")} /></Field>
        <Field label="Average win (R)"><input className="field" type="number" step="0.1" value={form.avg_win_r} onChange={update("avg_win_r")} /></Field>
        <Field label="Average loss (R)"><input className="field" type="number" step="0.1" value={form.avg_loss_r} onChange={update("avg_loss_r")} /></Field>
        <button className="btn-primary">Compute edge</button>
      </form>
    </Panel>
  );
}

function PipValue() {
  const [form, setForm] = useState({ lots: "1", pip_size: "0.0001", contract_size: "100000", quote_to_account_rate: "1" });
  const [result, setResult] = useState(null);
  const update = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const run = async (event) => {
    event.preventDefault();
    const { data } = await api.post("/calc/pip-value", {
      lots: Number(form.lots),
      pip_size: Number(form.pip_size),
      contract_size: Number(form.contract_size),
      quote_to_account_rate: Number(form.quote_to_account_rate),
    });
    setResult(data);
  };

  return (
    <Panel
      title="pip value"
      subtitle="Convert pips into account currency for any contract size."
      result={result && <Result rows={[
        { label: "Value per pip", value: money(result.pip_value), tone: "text-neon-300" },
        { label: "Value per point", value: money(result.per_point) },
        { label: "Value per lot", value: money(result.per_lot) },
        { label: "Units", value: number(result.units, 0) },
      ]} />}
    >
      <form onSubmit={run} className="grid gap-3 sm:grid-cols-2">
        <Field label="Lots"><input className="field" type="number" step="0.01" value={form.lots} onChange={update("lots")} /></Field>
        <Field label="Pip size">
          <select className="field" value={form.pip_size} onChange={update("pip_size")}>
            <option value="0.0001">0.0001</option>
            <option value="0.01">0.01</option>
            <option value="0.1">0.1</option>
          </select>
        </Field>
        <Field label="Contract size"><input className="field" type="number" step="any" value={form.contract_size} onChange={update("contract_size")} /></Field>
        <Field label="Quote → account rate"><input className="field" type="number" step="any" value={form.quote_to_account_rate} onChange={update("quote_to_account_rate")} /></Field>
        <button className="btn-primary sm:col-span-2">Compute pip value</button>
      </form>
    </Panel>
  );
}

export default function CalculatorPage() {
  const { account } = useAccounts();
  const [tab, setTab] = useState("position");

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="risk desk"
        title="Calculators"
        description="Six deterministic tools. No opinions, only arithmetic you can defend."
        actions={<Tabs value={tab} onChange={setTab} items={[
          { value: "position", label: "Position size" },
          { value: "rr", label: "Risk : Reward" },
          { value: "breakeven", label: "Breakeven" },
          { value: "expectancy", label: "Expectancy" },
          { value: "pip", label: "Pip value" },
        ]} />}
      />
      {tab === "position" && <PositionSize balance={account?.balance} />}
      {tab === "rr" && <RiskReward />}
      {tab === "breakeven" && <Breakeven />}
      {tab === "expectancy" && <Expectancy />}
      {tab === "pip" && <PipValue />}
    </div>
  );
}
