/**
 * Excel-compatible time-value-of-money helpers.
 * XIRR / XNPV follow Excel's convention: cash flows are discounted on an
 * actual/365 day basis relative to the first date in the series.
 */

const DAY_MS = 86_400_000;

export function daysBetween(a: Date, b: Date) {
  return Math.round((b.getTime() - a.getTime()) / DAY_MS);
}

export function xnpv(rate: number, values: number[], dates: Date[]) {
  const d0 = dates[0];
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (!v) continue;
    sum += v / Math.pow(1 + rate, daysBetween(d0, dates[i]) / 365);
  }
  return sum;
}

function dXnpv(rate: number, values: number[], dates: Date[]) {
  const d0 = dates[0];
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (!v) continue;
    const t = daysBetween(d0, dates[i]) / 365;
    sum += (-t * v) / Math.pow(1 + rate, t + 1);
  }
  return sum;
}

/** Returns NaN when the series has no sign change or does not converge. */
export function xirr(values: number[], dates: Date[], guess = 0.1): number {
  const hasPos = values.some((v) => v > 0);
  const hasNeg = values.some((v) => v < 0);
  if (!hasPos || !hasNeg) return NaN;

  // Newton-Raphson first
  let r = guess;
  for (let i = 0; i < 100; i++) {
    const f = xnpv(r, values, dates);
    const df = dXnpv(r, values, dates);
    if (!isFinite(f) || !isFinite(df) || df === 0) break;
    const next = r - f / df;
    if (!isFinite(next) || next <= -0.9999) break;
    if (Math.abs(next - r) < 1e-10) return next;
    r = next;
  }

  // Robust bisection fallback
  let lo = -0.99;
  let hi = 10;
  let flo = xnpv(lo, values, dates);
  const fhi = xnpv(hi, values, dates);
  if (Math.sign(flo) === Math.sign(fhi)) return NaN;
  for (let i = 0; i < 300; i++) {
    const mid = (lo + hi) / 2;
    const fm = xnpv(mid, values, dates);
    if (Math.abs(fm) < 1e-7) return mid;
    if (Math.sign(fm) === Math.sign(flo)) {
      lo = mid;
      flo = fm;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) / 2;
}

/** Excel RRI: equivalent compound growth rate. */
export function rri(periods: number, pv: number, fv: number) {
  if (pv <= 0 || fv <= 0 || periods <= 0) return NaN;
  return Math.pow(fv / pv, 1 / periods) - 1;
}

/** End-of-month date `offset` months after the month containing `d` (Excel EOMONTH). */
export function eomonth(d: Date, offset: number) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + offset + 1, 0));
}

export const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
