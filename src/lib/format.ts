/** Compact USD for headlines and tables: $6.5B, $796M, $200k, $1,000. */
export function usd(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "n/a";
  const a = Math.abs(n);
  if (a >= 1e9) return `$${trim((n / 1e9).toFixed(a >= 1e10 ? 0 : 1))}B`;
  if (a >= 1e6) return `$${trim((n / 1e6).toFixed(a >= 1e7 ? 0 : 1))}M`;
  if (a >= 1e4) return `$${trim((n / 1e3).toFixed(0))}k`;
  if (a >= 1) return `$${Math.round(n).toLocaleString("en-US")}`;
  if (a === 0) return "$0";
  return `$${n.toPrecision(2)}`;
}

/** Full USD with cents for quote evidence. */
export function usdExact(n: number): string {
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function price(n: number): string {
  if (n >= 1) return `$${n.toLocaleString("en-US", { maximumFractionDigits: 4 })}`;
  return `$${n.toPrecision(3)}`;
}

/** Percent with enough digits to be honest about tiny shares: 0.067%, 0.0021%. */
export function pct(share: number | null | undefined): string {
  if (share === null || share === undefined || !Number.isFinite(share)) return "n/a";
  const p = share * 100;
  if (p === 0) return "0%";
  if (p >= 10) return `${p.toFixed(0)}%`;
  if (p >= 1) return `${p.toFixed(1)}%`;
  return `${p.toPrecision(2)}%`;
}

/** Share kept by a sale: 99.9%, 93.5%. */
export function kept(k: number): string {
  return `${(k * 100).toFixed(1)}%`;
}

/** "1,500" in "1 in every 1,500", rounded to two significant digits. */
export function oneIn(share: number): string {
  if (!(share > 0)) return "none";
  const n = 1 / share;
  const mag = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return (Math.round(n / mag) * mag).toLocaleString("en-US");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2 Dec 2026" from YYYY-MM-DD, no time-zone drift. Non-breaking spaces: a date never splits across lines. */
export function day(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "2 Dec 2026, 23:48 UTC" */
export function utc(iso: string): string {
  return `${day(iso.slice(0, 10))}, ${iso.slice(11, 16)} UTC`;
}

/** "3 Dec 2026, 06:00 UTC" from a six-hour slot "2026-12-03T06". */
export function slotLabel(slot: string): string {
  return `${day(slot.slice(0, 10))}, ${slot.slice(11, 13)}:00 UTC`;
}

/** A change as a signed percent: "+12%", "−38%" (true minus sign), "0%". */
export function change(factor: number | null): string {
  if (factor === null || !Number.isFinite(factor)) return "n/a";
  const p = (factor - 1) * 100;
  if (Math.abs(p) < 0.5) return "0%";
  const body = Math.abs(p) >= 10 ? Math.abs(p).toFixed(0) : Math.abs(p).toFixed(1).replace(/\.0$/, "");
  return `${p > 0 ? "+" : "−"}${body}%`;
}

/** Counts for people and pools: 825k, 1.2M, 940. */
export function count(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "n/a";
  if (n >= 1e6) return `${trim((n / 1e6).toFixed(1))}M`;
  if (n >= 1e4) return `${Math.round(n / 1e3)}k`;
  return Math.round(n).toLocaleString("en-US");
}

/** Raw integer amount → human token amount with grouping. */
export function tokenAmount(raw: string, decimals: number): string {
  const s = raw.padStart(decimals + 1, "0");
  const whole = s.slice(0, s.length - decimals);
  const n = Number(`${whole}.${s.slice(s.length - decimals, s.length - decimals + 4)}`);
  return n >= 1000 ? Math.round(n).toLocaleString("en-US") : n.toLocaleString("en-US", { maximumFractionDigits: 4 });
}

/** Mint shown in full, in groups of 4. */
export function groups(a: string): string[] {
  return a.match(/.{1,4}/g) ?? [a];
}

const trim = (s: string) => s.replace(/\.0$/, "");
