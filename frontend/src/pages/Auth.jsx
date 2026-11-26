import { ArrowRight, Activity, BrainCircuit, Dices, ShieldCheck, Zap } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ErrorNote } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { apiError } from "../lib/api";

const FEATURES = [
  { icon: ShieldCheck, title: "Risk-first journaling", text: "Position sizing, R-multiples and daily loss guardrails on every trade." },
  { icon: Dices, title: "Monte Carlo engine", text: "Simulate 2,000 equity paths from your real R distribution in milliseconds." },
  { icon: BrainCircuit, title: "ML win probability", text: "Logistic regression trained on your own history scores each new setup." },
];

export default function Auth() {
  const { login, signup } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ email: "", password: "", username: "", full_name: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const update = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "login") {
        await login(form.email, form.password);
      } else {
        await signup({
          email: form.email,
          password: form.password,
          username: form.username,
          full_name: form.full_name || null,
        });
      }
      navigate("/");
    } catch (requestError) {
      setError(apiError(requestError));
    } finally {
      setBusy(false);
    }
  };

  const useDemo = async () => {
    setError("");
    setBusy(true);
    try {
      await login("demo@fxedge.app", "demo1234");
      navigate("/");
    } catch (requestError) {
      setError(apiError(requestError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-grid-faint bg-[size:44px_44px] opacity-40" />
      <div className="pointer-events-none absolute -left-40 top-10 h-96 w-96 rounded-full bg-neon-500/10 blur-[120px]" />
      <div className="pointer-events-none absolute -right-32 bottom-0 h-[26rem] w-[26rem] rounded-full bg-violet-500/10 blur-[130px]" />

      <div className="relative mx-auto grid min-h-screen w-full max-w-6xl items-center gap-10 px-5 py-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
        <div>
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl border border-neon-400/30 bg-neon-400/10 shadow-glow">
              <Zap className="h-5 w-5 text-neon-300" strokeWidth={2.4} />
            </span>
            <div>
              <p className="font-display text-xl font-semibold tracking-[0.24em] text-white">FXEDGE</p>
              <p className="font-mono text-[9px] uppercase tracking-[0.38em] text-slate-500">trading intelligence</p>
            </div>
          </div>

          <h1 className="mt-10 font-display text-4xl font-semibold leading-[1.1] tracking-tight text-white sm:text-5xl">
            Trade like an
            <span className="text-neon-400"> engineer</span>,
            <br />
            not a gambler.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
            FXedge turns your trade history into quant-grade statistics: equity curves, R-distributions,
            Monte Carlo risk-of-ruin and a logistic regression model that scores every setup before you click.
          </p>

          <div className="mt-8 grid gap-3">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.03]">
                  <feature.icon className="h-4 w-4 text-neon-300" strokeWidth={1.8} />
                </span>
                <div>
                  <p className="text-sm font-medium text-slate-200">{feature.title}</p>
                  <p className="text-xs text-slate-500">{feature.text}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4 font-mono text-[10px] uppercase tracking-[0.2em] text-slate-600">
            <span className="flex items-center gap-1.5"><Activity className="h-3 w-3" /> fastapi</span>
            <span>·</span>
            <span>scikit-learn</span>
            <span>·</span>
            <span>monte carlo</span>
            <span>·</span>
            <span>jwt secured</span>
          </div>
        </div>

        <div className="panel relative p-6 shadow-glow sm:p-8">
          <div className="mb-6 flex rounded-xl border border-white/10 bg-ink-900/70 p-1">
            {["login", "signup"].map((item) => (
              <button
                key={item}
                onClick={() => {
                  setMode(item);
                  setError("");
                }}
                className={`flex-1 rounded-lg py-2 text-xs font-semibold uppercase tracking-[0.18em] transition ${
                  mode === item ? "bg-neon-400/15 text-neon-300 shadow-[inset_0_0_0_1px_rgba(56,232,255,0.25)]" : "text-slate-500"
                }`}
              >
                {item === "login" ? "Sign in" : "Create account"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-4">
            {mode === "signup" && (
              <>
                <div>
                  <span className="label">Username</span>
                  <input className="field" value={form.username} onChange={update("username")} placeholder="raptor_trades" required minLength={3} />
                </div>
                <div>
                  <span className="label">Display name</span>
                  <input className="field" value={form.full_name} onChange={update("full_name")} placeholder="Optional" />
                </div>
              </>
            )}
            <div>
              <span className="label">Email</span>
              <input className="field" type="email" value={form.email} onChange={update("email")} placeholder="you@desk.com" required />
            </div>
            <div>
              <span className="label">Password</span>
              <input className="field" type="password" value={form.password} onChange={update("password")} placeholder="••••••••" required minLength={6} />
            </div>

            <ErrorNote message={error} />

            <button type="submit" className="btn-primary w-full" disabled={busy}>
              {busy ? "Authenticating…" : mode === "login" ? "Enter the desk" : "Create account"}
              {!busy && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <button onClick={useDemo} className="btn-ghost mt-3 w-full" disabled={busy}>
            Explore demo account
          </button>

          <p className="mt-5 text-center font-mono text-[10px] leading-relaxed tracking-wider text-slate-600">
            demo@fxedge.app · demo1234
          </p>
        </div>
      </div>
    </div>
  );
}
