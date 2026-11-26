import clsx from "clsx";
import { Loader2, TriangleAlert } from "lucide-react";

export function Card({ className, children, hover = false, ...rest }) {
  return (
    <div
      className={clsx("panel", hover && "panel-hover", "p-5", className)}
      {...rest}
    >
      {children}
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && (
          <p className="mb-1 font-mono text-[11px] uppercase tracking-[0.28em] text-neon-400/80">
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          {title}
        </h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-slate-400">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const TONES = {
  default: "text-white",
  profit: "text-profit",
  loss: "text-loss",
  neon: "text-neon-400",
};

export function Stat({ label, value, sub, tone = "default", icon: Icon, className }) {
  return (
    <div className={clsx("panel panel-hover p-4", className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">{label}</p>
        {Icon && <Icon className="h-4 w-4 text-slate-600" strokeWidth={1.6} />}
      </div>
      <p className={clsx("mt-2 font-mono text-xl font-semibold tracking-tight", TONES[tone])}>{value}</p>
      {sub && <p className="mt-1 text-[11px] text-slate-500">{sub}</p>}
    </div>
  );
}

export function Badge({ children, tone = "neutral", className }) {
  const tones = {
    neutral: "border-white/10 bg-white/[0.04] text-slate-400",
    neon: "border-neon-400/30 bg-neon-400/10 text-neon-300",
    profit: "border-profit/30 bg-profit/10 text-profit",
    loss: "border-loss/30 bg-loss/10 text-loss",
    warning: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  };
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em]",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Spinner({ label = "Loading" }) {
  return (
    <div className="flex items-center gap-2 py-10 text-sm text-slate-500">
      <Loader2 className="h-4 w-4 animate-spin text-neon-400" />
      {label}…
    </div>
  );
}

export function Empty({ title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.015] px-6 py-12 text-center">
      <p className="font-display text-sm font-medium text-slate-300">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorNote({ message }) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2 rounded-xl border border-loss/25 bg-loss/10 px-3 py-2 text-xs text-loss">
      <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      {label && <span className="label">{label}</span>}
      {children}
      {hint && <span className="mt-1 block text-[10px] text-slate-600">{hint}</span>}
    </label>
  );
}

export function Tabs({ items, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1 rounded-xl border border-white/10 bg-ink-900/60 p-1">
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          onClick={() => onChange(item.value)}
          className={clsx(
            "rounded-lg px-3 py-1.5 text-xs font-medium transition",
            value === item.value
              ? "bg-neon-400/15 text-neon-300 shadow-[inset_0_0_0_1px_rgba(56,232,255,0.25)]"
              : "text-slate-500 hover:text-slate-300"
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
