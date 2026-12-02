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
