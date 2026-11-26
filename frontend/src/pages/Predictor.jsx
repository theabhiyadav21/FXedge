import clsx from "clsx";
import { BrainCircuit, RefreshCw, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge, Card, ErrorNote, Field, PageHeader, Spinner } from "../components/ui";
import { useAccounts } from "../context/AccountContext";
import api, { apiError } from "../lib/api";
import { percent } from "../lib/format";

const SESSIONS = ["asian", "london", "newyork", "sydney"];
const EMOTIONS = ["confident", "neutral", "fearful", "greedy", "fomo", "revenge"];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function Gauge({ probability }) {
  const radius = 68;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - probability);
  const color = probability >= 0.6 ? "#34f5a1" : probability >= 0.45 ? "#38e8ff" : "#ff5c7a";
  return (
    <div className="relative grid place-items-center">
      <svg width="180" height="180" className="-rotate-90">
        <circle cx="90" cy="90" r={radius} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="10" />
        <circle
          cx="90"
          cy="90"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 700ms ease" }}
        />
      </svg>
      <div className="absolute text-center">
        <p className="font-mono text-3xl font-semibold text-white">{(probability * 100).toFixed(1)}%</p>
        <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-slate-500">win probability</p>
      </div>
    </div>
  );
}

export default function Predictor() {
  const { selectedId } = useAccounts();
  const [status, setStatus] = useState(null);
  const [training, setTraining] = useState(false);
  const [trainError, setTrainError] = useState("");
  const [trainInfo, setTrainInfo] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [predictError, setPredictError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    symbol: "EURUSD",
    direction: "long",
    lot_size: "0.2",
    planned_rr: "2.5",
    session: "london",
    emotion: "confident",
    hour_of_day: "9",
    day_of_week: "1",
  });

  const refreshStatus = () =>
    api.get("/ml/status").then((response) => setStatus(response.data)).catch(() => setStatus({ trained: false }));

  useEffect(() => {
    refreshStatus();
  }, []);

  const update = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const train = async () => {
    setTraining(true);
    setTrainError("");
    try {
      const { data } = await api.post("/ml/train", { account_id: selectedId });
      setTrainInfo(data);
      await refreshStatus();
    } catch (requestError) {
      setTrainError(apiError(requestError));
    } finally {
      setTraining(false);
    }
  };

  const predict = async (event) => {
    event.preventDefault();
    setBusy(true);
    setPredictError("");
    setPrediction(null);
    try {
      const { data } = await api.post("/ml/predict-win", {
        symbol: form.symbol,
        direction: form.direction,
        lot_size: Number(form.lot_size),
        planned_rr: Number(form.planned_rr),
        session: form.session,
        emotion: form.emotion,
        hour_of_day: Number(form.hour_of_day),
        day_of_week: Number(form.day_of_week),
      });
      setPrediction(data);
    } catch (requestError) {
      setPredictError(apiError(requestError));
    } finally {
      setBusy(false);
    }
  };

  if (!status) return <Spinner label="Checking model" />;

  const maxImpact = prediction ? Math.max(...prediction.drivers.map((driver) => Math.abs(driver.impact)), 0.0001) : 1;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="machine learning"
        title="Win Probability Model"
        description="A logistic regression trained on your own closed trades. Features: planned R:R, lot size, direction, session, emotion, symbol and entry hour."
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-y-4">
          <Card>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Model state</p>
                <p className="mt-1 font-display text-lg font-semibold text-white">
                  {status.trained ? "Trained and ready" : "Not trained"}
                </p>
              </div>
              <BrainCircuit className={clsx("h-6 w-6", status.trained ? "text-neon-300" : "text-slate-600")} />
            </div>

            {status.trained ? (
              <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                {[
                  ["Samples", status.samples],
                  ["Holdout accuracy", percent(status.accuracy * 100)],
                  ["ROC AUC", status.auc ? status.auc.toFixed(3) : "—"],
                  ["Base win rate", percent(status.win_rate)],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                    <p className="text-[9px] uppercase tracking-[0.16em] text-slate-600">{label}</p>
                    <p className="mt-1 font-mono text-sm text-slate-100">{value}</p>
                  </div>
                ))}
                <p className="col-span-2 font-mono text-[10px] text-slate-600">
                  trained {new Date(status.trained_at).toLocaleString("en-GB")}
                </p>
              </div>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-slate-500">
                Log at least 20 closed trades (with both wins and losses), then train. The model learns
                which conditions historically produced winners for you.
              </p>
            )}

            <div className="mt-3"><ErrorNote message={trainError} /></div>
            {trainInfo && !trainError && (
              <p className="mt-3 rounded-lg border border-profit/20 bg-profit/[0.07] px-3 py-2 text-[11px] text-profit">
                Model retrained on {trainInfo.samples} trades · accuracy {percent(trainInfo.accuracy * 100)} · AUC {trainInfo.auc ?? "—"}
              </p>
            )}

            <button onClick={train} className="btn-primary mt-4 w-full" disabled={training}>
              <RefreshCw className={clsx("h-4 w-4", training && "animate-spin")} />
              {training ? "Training…" : status.trained ? "Retrain model" : "Train model"}
            </button>
          </Card>

          <Card>
            <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Pipeline</p>
            <div className="mt-3 space-y-2 text-[11px]">
              {[
                ["Numeric", "planned R:R · lot size · entry hour · weekday"],
                ["Categorical", "direction · session · emotion · symbol"],
                ["Preprocessing", "StandardScaler + one-hot encoding"],
                ["Classifier", "LogisticRegression (balanced, C=1.0)"],
                ["Validation", "75 / 25 holdout, accuracy + ROC AUC"],
              ].map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-3 border-b border-white/[0.04] pb-2 last:border-0">
                  <span className="shrink-0 text-slate-600">{label}</span>
                  <span className="text-right font-mono text-slate-400">{value}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Score a setup</p>
            <form onSubmit={predict} className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Symbol"><input className="field uppercase" value={form.symbol} onChange={update("symbol")} /></Field>
              <Field label="Direction">
                <select className="field" value={form.direction} onChange={update("direction")}>
                  <option value="long">Long</option>
                  <option value="short">Short</option>
                </select>
              </Field>
              <Field label="Lot size"><input className="field" type="number" step="0.01" value={form.lot_size} onChange={update("lot_size")} /></Field>
              <Field label="Planned R:R"><input className="field" type="number" step="0.1" value={form.planned_rr} onChange={update("planned_rr")} /></Field>
              <Field label="Session">
                <select className="field" value={form.session} onChange={update("session")}>
                  {SESSIONS.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </Field>
              <Field label="Emotion">
                <select className="field" value={form.emotion} onChange={update("emotion")}>
                  {EMOTIONS.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </Field>
              <Field label="Entry hour">
                <select className="field" value={form.hour_of_day} onChange={update("hour_of_day")}>
                  {Array.from({ length: 24 }).map((_, hour) => (
                    <option key={hour} value={hour}>{String(hour).padStart(2, "0")}:00</option>
                  ))}
                </select>
              </Field>
              <Field label="Weekday">
                <select className="field" value={form.day_of_week} onChange={update("day_of_week")}>
                  {DAYS.map((day, index) => <option key={day} value={index}>{day}</option>)}
                </select>
              </Field>
              <div className="sm:col-span-2"><ErrorNote message={predictError} /></div>
              <button className="btn-primary sm:col-span-2" disabled={busy}>
                <Sparkles className="h-4 w-4" />
                {busy ? "Scoring…" : "Predict win probability"}
              </button>
            </form>
          </Card>

          {prediction && (
            <Card className="bg-neon-400/[0.03]">
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <Gauge probability={prediction.probability} />
                <div className="flex-1">
                  <Badge tone={prediction.probability >= 0.5 ? "profit" : "warning"}>{prediction.verdict}</Badge>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">
                    Trained on {prediction.samples} trades · holdout accuracy {percent(prediction.accuracy * 100)}.
                  </p>
                  <div className="mt-3 space-y-2">
                    {prediction.drivers.slice(0, 5).map((driver) => (
                      <div key={driver.feature}>
                        <div className="flex justify-between text-[10px]">
                          <span className="text-slate-500">{driver.feature}</span>
                          <span className={clsx("font-mono", driver.impact >= 0 ? "text-profit" : "text-loss")}>
                            {driver.impact > 0 ? "+" : ""}{driver.impact.toFixed(3)}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
                          <div
                            className={clsx("h-full rounded-full", driver.impact >= 0 ? "bg-profit/70" : "bg-loss/70")}
                            style={{ width: `${Math.max((Math.abs(driver.impact) / maxImpact) * 100, 4)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <p className="mt-4 rounded-lg border border-amber-400/20 bg-amber-400/[0.07] px-3 py-2 text-[10px] leading-relaxed text-amber-200/90">
                ML estimate based on your past data — not a guarantee. Trading involves risk of loss.
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
