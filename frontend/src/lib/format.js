export const cx = (...values) => values.filter(Boolean).join(" ");

export function money(value, currency = "USD", digits = 2) {
  const number = Number(value || 0);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(number);
}

export function signedMoney(value, currency = "USD") {
  const number = Number(value || 0);
  const formatted = money(Math.abs(number), currency);
  if (number > 0) return `+${formatted}`;
  if (number < 0) return `-${formatted}`;
  return formatted;
}

export function number(value, digits = 2) {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number(value || 0));
}

export function percent(value, digits = 1) {
  return `${number(value, digits)}%`;
}

export function signedPercent(value, digits = 1) {
  const num = Number(value || 0);
  return `${num > 0 ? "+" : ""}${number(num, digits)}%`;
}

export function rMultiple(value) {
  if (value === null || value === undefined) return "—";
  const num = Number(value);
  return `${num > 0 ? "+" : ""}${num.toFixed(2)}R`;
}

export function dateShort(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

export function dateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function isoInput(value) {
  const date = value ? new Date(value) : new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}

export function toneForValue(value) {
  const num = Number(value || 0);
  if (num > 0) return "text-profit";
  if (num < 0) return "text-loss";
  return "text-slate-400";
}
