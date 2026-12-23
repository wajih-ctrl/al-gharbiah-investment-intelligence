import type { FieldFormat } from "./fields";

const nf = (d: number) => new Intl.NumberFormat("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

export function sarM(v: number, d = 1) {
  if (!isFinite(v)) return "—";
  return `${nf(d).format(v / 1e6)}`;
}

/** Compact SAR, e.g. "SAR 1.28 bn", "SAR 542.2 M" */
export function sar(v: number, opts: { d?: number; unit?: "auto" | "M" | "bn" | "K" | "raw"; prefix?: boolean } = {}) {
  if (!isFinite(v)) return "—";
  const { unit = "auto", prefix = true } = opts;
  const abs = Math.abs(v);
  const p = prefix ? "SAR " : "";
  const sign = v < 0 ? "−" : "";
  if (unit === "raw") return `${sign}${p}${nf(opts.d ?? 0).format(abs)}`;
  if (unit === "bn" || (unit === "auto" && abs >= 1e9)) return `${sign}${p}${nf(opts.d ?? 2).format(abs / 1e9)} bn`;
  if (unit === "M" || (unit === "auto" && abs >= 1e6)) return `${sign}${p}${nf(opts.d ?? 1).format(abs / 1e6)} M`;
  if (unit === "K" || (unit === "auto" && abs >= 1e3)) return `${sign}${p}${nf(opts.d ?? 0).format(abs / 1e3)} K`;
  return `${sign}${p}${nf(opts.d ?? 0).format(abs)}`;
}

export function pct(v: number, d = 1) {
  if (!isFinite(v)) return "—";
  return `${nf(d).format(v * 100)}%`;
}

export function num(v: number, d = 0) {
  if (!isFinite(v)) return "—";
  return nf(d).format(v);
}

export function multiple(v: number, d = 2) {
  if (!isFinite(v)) return "—";
  return `${nf(d).format(v)}x`;
}

/** Signed delta helpers */
export function dPct(v: number, d = 1) {
  if (!isFinite(v)) return "—";
  const s = v > 0 ? "+" : v < 0 ? "−" : "±";
  return `${s}${nf(d).format(Math.abs(v * 100))}%`;
}

export function dPts(v: number, d = 1) {
  if (!isFinite(v)) return "—";
  const s = v > 0 ? "+" : v < 0 ? "−" : "±";
  return `${s}${nf(d).format(Math.abs(v * 100))} pts`;
}

export function dSar(v: number, d = 1) {
  if (!isFinite(v)) return "—";
  const s = v > 0 ? "+" : v < 0 ? "−" : "±";
  return `${s}${nf(d).format(Math.abs(v) / 1e6)} M`;
}

export function months(v: number) {
  if (!isFinite(v)) return "—";
  const y = Math.floor(v / 12);
  const m = Math.round(v % 12);
  return m ? `${y}y ${m}m` : `${y} yrs`;
}

export function fieldDisplay(v: number, f: FieldFormat) {
  switch (f) {
    case "pct":
      return pct(v, v !== 0 && Math.abs(v) < 0.1 ? 2 : 1);
    case "sar":
      return `SAR ${num(v, 0)}`;
    case "sarM":
      return sar(v, { unit: "M", d: 1 });
    case "sarsqm":
      return `SAR ${num(v, 0)}/sqm`;
    case "sqm":
      return `${num(v, 0)} sqm`;
    case "months":
      return `${num(v, 0)} mo`;
    case "keys":
      return `${num(v, 0)} keys`;
    case "units":
      return `${num(v, 0)} units`;
    default:
      return num(v, 2);
  }
}

/** Value shown/edited in input boxes */
export function toInput(v: number, f: FieldFormat) {
  if (f === "pct") return +(v * 100).toFixed(3);
  if (f === "sarM") return +(v / 1e6).toFixed(2);
  if (f === "keys" || f === "units") return Math.round(v);
  return +v.toFixed(2);
}

export function fromInput(v: number, f: FieldFormat) {
  if (f === "pct") return v / 100;
  if (f === "sarM") return v * 1e6;
  return v;
}

export function inputSuffix(f: FieldFormat) {
  switch (f) {
    case "pct":
      return "%";
    case "sar":
      return "SAR";
    case "sarM":
      return "SAR M";
    case "sarsqm":
      return "SAR/sqm";
    case "sqm":
      return "sqm";
    case "months":
      return "months";
    case "keys":
      return "keys";
    case "units":
      return "units";
    default:
      return "";
  }
}

export const shortDate = (d: Date) =>
  d.toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

export const timeAgo = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
};
