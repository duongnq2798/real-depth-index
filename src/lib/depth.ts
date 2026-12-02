import type { Depth, Sounding, TokenSnapshot } from "./types.ts";

/** Sell sizes in USD, a 1-2-5 ladder from $1k to $50M. */
export const LADDER_USD = [
  1e3, 2e3, 5e3, 1e4, 2e4, 5e4, 1e5, 2e5, 5e5, 1e6, 2e6, 5e6, 1e7, 2e7, 5e7,
] as const;

/** Stop sounding once a sale keeps less than this: every threshold has already been crossed. */
export const STOP_BELOW_KEPT = 0.9;

export const LOSSES = { d2: 0.02, d5: 0.05, d10: 0.1 } as const;

/**
 * Raw token amount (integer string) worth `usd` at `priceUsd`, for a token with `decimals`.
 * Uses 13 significant digits and BigInt scaling, so large raw amounts (e.g. BONK, 5 decimals, $50M) stay exact
 * past Number's 2^53 limit.
 */
export function rawForUsd(usd: number, priceUsd: number, decimals: number): string {
  if (!(usd > 0) || !(priceUsd > 0) || !Number.isInteger(decimals) || decimals < 0) return "0";
  const tokens = usd / priceUsd;
  const [mant, expStr] = tokens.toExponential(12).split("e");
  const digits = BigInt(mant.replace(".", "").replace("-", ""));
  const shift = Number(expStr) - 12 + decimals;
  const raw = shift >= 0 ? digits * 10n ** BigInt(shift) : digits / 10n ** BigInt(-shift);
  return raw.toString();
}

/**
 * Real Depth at a loss threshold: the largest quoted sale before the first one that kept less than (1 − loss).
 * A lower bound read straight from a quote: never interpolated, and a lucky larger quote after a failure never counts.
 */
export function depthAt(soundings: Sounding[], loss: number): number | null {
  let best: number | null = null;
  for (const s of [...soundings].sort((a, b) => a.usd - b.usd)) {
    if (s.kept < 1 - loss) break;
    best = s.usd;
  }
  return best;
}

export function depthOf(soundings: Sounding[]): Depth {
  return { d2: depthAt(soundings, LOSSES.d2), d5: depthAt(soundings, LOSSES.d5), d10: depthAt(soundings, LOSSES.d10) };
}

/** True when the whole ladder was quoted and the top still kept ≥90%. */
export function isCapped(soundings: Sounding[]): boolean {
  const top = soundings.find((s) => s.usd === LADDER_USD[LADDER_USD.length - 1]);
  return !!top && top.kept >= 1 - LOSSES.d10;
}

/** Real Depth at 5% ÷ market cap. */
export function depthRatio(t: Pick<TokenSnapshot, "depth" | "marketCapUsd">): number | null {
  if (!(t.marketCapUsd > 0)) return null;
  return (t.depth.d5 ?? 0) / t.marketCapUsd;
}

export interface Totals {
  tokens: number;
  marketCapUsd: number;
  depth2Usd: number;
  depth5Usd: number;
  depth10Usd: number;
  /** depth5Usd ÷ marketCapUsd */
  ratio5: number;
  /** Tokens where not even a $1k sale kept 95%. */
  dry5: number;
}

export function totals(tokens: TokenSnapshot[]): Totals {
  const sum = (f: (t: TokenSnapshot) => number) => tokens.reduce((a, t) => a + f(t), 0);
  const marketCapUsd = sum((t) => t.marketCapUsd);
  const depth5Usd = sum((t) => t.depth.d5 ?? 0);
  return {
    tokens: tokens.length,
    marketCapUsd,
    depth2Usd: sum((t) => t.depth.d2 ?? 0),
    depth5Usd,
    depth10Usd: sum((t) => t.depth.d10 ?? 0),
    ratio5: marketCapUsd > 0 ? depth5Usd / marketCapUsd : 0,
    dry5: tokens.filter((t) => t.depth.d5 === null).length,
  };
}

/** Depth contours, one decade each, drawn on the chart like depth lines on a nautical chart. */
export const CONTOURS = [0.01, 0.001, 0.0001] as const;

export type Band = "deep" | "moderate" | "shallow" | "dry";

/** Band by depth ratio (Real Depth at 5% ÷ market cap), in decades. */
export function band(ratio: number | null, d5: number | null): Band {
  if (d5 === null || ratio === null) return "dry";
  if (ratio >= 0.001) return "deep";
  if (ratio >= 0.0001) return "moderate";
  return "shallow";
}

export const BAND_LABEL: Record<Band, string> = {
  deep: "0.1% of market cap or more",
  moderate: "0.01–0.1% of market cap",
  shallow: "Under 0.01% of market cap",
  dry: "Not even $1k at 5%",
};

/** Market-cap rank vs Real Depth rank within the index (1 = largest). Ties in depth keep market-cap order. */
export function ranks(tokens: TokenSnapshot[]): Map<string, { cap: number; depth: number }> {
  const byCap = [...tokens].sort((a, b) => b.marketCapUsd - a.marketCapUsd);
  const byDepth = [...byCap].sort((a, b) => (b.depth.d5 ?? 0) - (a.depth.d5 ?? 0));
  const m = new Map<string, { cap: number; depth: number }>();
  byCap.forEach((t, i) => m.set(t.id, { cap: i + 1, depth: 0 }));
  byDepth.forEach((t, i) => (m.get(t.id)!.depth = i + 1));
  return m;
}
