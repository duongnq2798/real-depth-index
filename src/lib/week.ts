import type { Snapshot, SnapshotIndexEntry } from "./types.ts";

/**
 * The stored soundings read as one run: does real depth move like paper value?
 *
 * Everything comes from committed snapshots (index.json totals and each snapshot's per-token Real Depth at 5%).
 * Nothing is interpolated: a token's depth is the ladder rung the stored quotes reached.
 */

/** A move this large between two soundings in a row counts as a big swing. */
export const BIG_STEP = 0.1;
/** How many tokens each list shows. */
export const LIST = 5;

export interface WeekToken {
  id: string;
  symbol: string;
  /** Times its Real Depth at 5% differed from the sounding before (out of count − 1). */
  changes: number;
  /** Smallest and largest depth it reached; null = couldn't take $1,000 at 5%. */
  low: number | null;
  high: number | null;
  /** Soundings where it couldn't take $1,000 at 5%. */
  dry: number;
  /** Depth at the newest sounding. */
  now: number | null;
}

export interface Week {
  count: number;
  firstSlot: string;
  lastSlot: string;
  mcap: { first: number; last: number; medianStep: number; bigSteps: number };
  depth: { first: number; last: number; medianStep: number; bigSteps: number; low: { slot: string; usd: number }; high: { slot: string; usd: number } };
  /** Both totals as an index, 100 at the first sounding. */
  series: Array<{ slot: string; mcap: number; depth: number }>;
  /** Tokens present (and sounded without error) in every sounding. */
  tracked: number;
  /** Most changes first; only tokens that changed. */
  flicker: WeekToken[];
  /** Never changed and always had depth; deepest first. */
  steady: WeekToken[];
  steadyCount: number;
  /** Couldn't take $1,000 at 5% in any sounding. */
  dryAll: WeekToken[];
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return 0;
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Absolute relative change between each pair of values in a row. */
const steps = (xs: number[]) => xs.slice(1).map((x, i) => (xs[i] ? Math.abs(x - xs[i]) / xs[i] : 0));
/** Float slack, so a move of exactly 10% counts as 10%. */
const EPS = 1e-9;

export function weekOf(entries: SnapshotIndexEntry[], snaps: Snapshot[]): Week | null {
  if (entries.length < 2 || snaps.length !== entries.length) return null;
  const first = entries[0];
  const last = entries.at(-1)!;
  const mc = entries.map((e) => e.marketCapUsd);
  const dp = entries.map((e) => e.depth5Usd);
  const lowI = dp.indexOf(Math.min(...dp));
  const highI = dp.indexOf(Math.max(...dp));
  const mSteps = steps(mc);
  const dSteps = steps(dp);

  const per = new Map<string, { symbol: string; vals: Array<number | null> }>();
  for (const s of snaps) {
    for (const t of s.tokens) {
      if (t.problem?.kind === "error") continue;
      const row = per.get(t.id) ?? { symbol: t.symbol, vals: [] };
      row.vals.push(t.depth.d5);
      per.set(t.id, row);
    }
  }
  const tokens: WeekToken[] = [];
  for (const [id, r] of per) {
    if (r.vals.length !== snaps.length) continue;
    let changes = 0;
    for (let i = 1; i < r.vals.length; i++) if (r.vals[i] !== r.vals[i - 1]) changes++;
    const have = r.vals.filter((v): v is number => v !== null);
    tokens.push({
      id,
      symbol: r.symbol,
      changes,
      low: have.length === r.vals.length ? Math.min(...have) : null,
      high: have.length ? Math.max(...have) : null,
      dry: r.vals.length - have.length,
      now: r.vals.at(-1) ?? null,
    });
  }
  const bySym = (a: WeekToken, b: WeekToken) => a.symbol.localeCompare(b.symbol);
  const steadyAll = tokens.filter((t) => t.changes === 0 && t.dry === 0).sort((a, b) => (b.now ?? 0) - (a.now ?? 0) || bySym(a, b));

  return {
    count: entries.length,
    firstSlot: first.slot,
    lastSlot: last.slot,
    mcap: { first: first.marketCapUsd, last: last.marketCapUsd, medianStep: median(mSteps), bigSteps: mSteps.filter((x) => x >= BIG_STEP - EPS).length },
    depth: {
      first: first.depth5Usd,
      last: last.depth5Usd,
      medianStep: median(dSteps),
      bigSteps: dSteps.filter((x) => x >= BIG_STEP - EPS).length,
      low: { slot: entries[lowI].slot, usd: dp[lowI] },
      high: { slot: entries[highI].slot, usd: dp[highI] },
    },
    series: entries.map((e) => ({ slot: e.slot, mcap: (e.marketCapUsd / first.marketCapUsd) * 100, depth: (e.depth5Usd / first.depth5Usd) * 100 })),
    tracked: tokens.length,
    flicker: tokens
      .filter((t) => t.changes > 0)
      .sort((a, b) => b.changes - a.changes || bySym(a, b))
      .slice(0, LIST),
    steady: steadyAll.slice(0, LIST),
    steadyCount: steadyAll.length,
    dryAll: tokens.filter((t) => t.dry === snaps.length).sort(bySym),
  };
}

export interface TokenRun {
  /** Soundings this token was measured in (quote errors left out), and how many are stored in all. */
  count: number;
  total: number;
  firstSlot: string;
  lastSlot: string;
  /** Times its Real Depth at 5% differed from the measured sounding before (out of count − 1). */
  changes: number;
  /** Soundings where it couldn't take $1,000 at 5%. */
  dry: number;
  /** Smallest and largest depth reached, with the first sounding that reached it; null when it never had depth. */
  low: { slot: string; usd: number } | null;
  high: { slot: string; usd: number } | null;
  depth: { first: number | null; last: number | null };
  mcap: { first: number; last: number };
}

/** One token across the stored soundings: how often its depth moved, and how far paper value went meanwhile. */
export function tokenRun(points: Array<{ slot: string; d5: number | null; marketCapUsd: number }>, total: number): TokenRun | null {
  if (points.length < 2) return null;
  let changes = 0;
  for (let i = 1; i < points.length; i++) if (points[i].d5 !== points[i - 1].d5) changes++;
  let low: TokenRun["low"] = null;
  let high: TokenRun["high"] = null;
  let dry = 0;
  for (const p of points) {
    if (p.d5 === null) {
      dry++;
      continue;
    }
    if (!low || p.d5 < low.usd) low = { slot: p.slot, usd: p.d5 };
    if (!high || p.d5 > high.usd) high = { slot: p.slot, usd: p.d5 };
  }
  const first = points[0];
  const last = points.at(-1)!;
  return {
    count: points.length,
    total,
    firstSlot: first.slot,
    lastSlot: last.slot,
    changes,
    dry,
    low,
    high,
    depth: { first: first.d5, last: last.d5 },
    mcap: { first: first.marketCapUsd, last: last.marketCapUsd },
  };
}
