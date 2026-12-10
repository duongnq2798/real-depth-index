import type { Snapshot, TokenSnapshot } from "./types.ts";

/**
 * Which number on CoinGecko tells you how big a sale a token can take?
 *
 * Take every pair of index tokens whose Real Depth at 5% differs. For one CoinGecko number, the guess is "the token with
 * the larger value takes the larger sale" (for the top-10 share, the smaller value). We count how often that guess is
 * right. A coin toss is right half the time. Pairs where the number is equal, or missing for either token, decide
 * nothing and are left out. Nothing is fitted: every count comes from the stored snapshot.
 *
 * Real Depth: the stored ladder rung. A token that couldn't take $1,000 at 5% (or had no route at all) counts as 0, below
 * every token that could. Tokens whose quotes failed are left out, like everywhere else on the site.
 */

export interface Predictor {
  key: "reserve" | "volume" | "gt" | "holders" | "mcap" | "top10";
  /** Plain name of the number. */
  label: string;
  /** The same, after "Guess by". */
  guess: string;
  /** The CoinGecko field: "onchain" = /onchain token data (multi or info), "markets" = /coins/markets. */
  source: string;
  /** The guess: larger is deeper, or smaller is deeper. */
  larger: boolean;
  read: (t: TokenSnapshot) => number | null | undefined;
}

export const PREDICTORS: Predictor[] = [
  { key: "reserve", label: "Money in its pools", guess: "the money in their pools", source: "onchain total_reserve_in_usd", larger: true, read: (t) => t.onchain?.reserveUsd },
  { key: "volume", label: "Trading in the last 24 hours", guess: "their trading in the last 24 hours", source: "onchain volume_usd.h24", larger: true, read: (t) => t.onchain?.volume24hUsd },
  { key: "gt", label: "GeckoTerminal score", guess: "their GeckoTerminal score", source: "onchain gt_score", larger: true, read: (t) => t.onchain?.gtScore },
  { key: "holders", label: "Number of holders", guess: "their number of holders", source: "onchain holders.count", larger: true, read: (t) => t.onchain?.holders },
  { key: "mcap", label: "Market cap", guess: "market cap", source: "markets market_cap", larger: true, read: (t) => t.marketCapUsd },
  {
    key: "top10",
    label: "Less held by the 10 largest wallets",
    guess: "how little their 10 largest wallets hold",
    source: "onchain top_10 share",
    larger: false,
    read: (t) => t.onchain?.top10Pct,
  },
];

export interface Score {
  key: Predictor["key"];
  label: string;
  guess: string;
  source: string;
  /** Pairs the number decided (depths differ, values differ, both present). */
  pairs: number;
  /** Of those, how many it got right. */
  right: number;
  /** right / pairs. */
  share: number;
}

const depthOf = (t: TokenSnapshot) => t.depth.d5 ?? 0;

/** Tokens the comparison may use: sounded, quotes not failed. */
export const usable = (tokens: TokenSnapshot[]) => tokens.filter((t) => t.problem?.kind !== "error");

export function score(tokens: TokenSnapshot[], p: Predictor): Score | null {
  const rows = usable(tokens)
    .map((t) => ({ x: p.read(t), y: depthOf(t) }))
    .filter((r): r is { x: number; y: number } => typeof r.x === "number" && Number.isFinite(r.x));
  let pairs = 0;
  let right = 0;
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      const dx = rows[i].x - rows[j].x;
      const dy = rows[i].y - rows[j].y;
      if (dx === 0 || dy === 0) continue;
      pairs++;
      const sameWay = dx > 0 === dy > 0;
      if (sameWay === p.larger) right++;
    }
  }
  return pairs ? { key: p.key, label: p.label, guess: p.guess, source: p.source, pairs, right, share: right / pairs } : null;
}

/** Every predictor on one snapshot, best first. Empty when the snapshot has no CoinGecko onchain facts. */
export function scores(tokens: TokenSnapshot[]): Score[] {
  if (!tokens.some((t) => t.onchain)) return [];
  return PREDICTORS.map((p) => score(tokens, p))
    .filter((s): s is Score => s !== null)
    .sort((a, b) => b.share - a.share);
}

export interface PredictorRun {
  /** Newest snapshot, best first. */
  now: Score[];
  /** Tokens the newest comparison used. */
  tokens: number;
  /** Soundings with CoinGecko onchain facts. */
  count: number;
  firstSlot: string;
  /** The sounding `now` is from. */
  newestSlot: string;
  /** Lowest and highest share of each number across those soundings. */
  range: Record<string, { low: number; high: number }>;
  /** Soundings in which money in pools beat market cap. */
  poolBeatsCap: number;
}

/** The newest comparison, and how much it moved across every stored sounding that has onchain facts. */
export function predictorRun(snaps: Array<{ slot: string; s: Snapshot }>): PredictorRun | null {
  const withFacts = snaps.filter(({ s }) => s.tokens.some((t) => t.onchain));
  if (!withFacts.length) return null;
  const range: PredictorRun["range"] = {};
  let poolBeatsCap = 0;
  for (const { s } of withFacts) {
    const sc = scores(s.tokens);
    for (const x of sc) {
      const r = range[x.key];
      range[x.key] = r ? { low: Math.min(r.low, x.share), high: Math.max(r.high, x.share) } : { low: x.share, high: x.share };
    }
    const pool = sc.find((x) => x.key === "reserve");
    const cap = sc.find((x) => x.key === "mcap");
    if (pool && cap && pool.share > cap.share) poolBeatsCap++;
  }
  const newest = withFacts[withFacts.length - 1].s;
  return {
    now: scores(newest.tokens),
    tokens: usable(newest.tokens).length,
    count: withFacts.length,
    firstSlot: withFacts[0].slot,
    newestSlot: withFacts[withFacts.length - 1].slot,
    range,
    poolBeatsCap,
  };
}

/** "87 in 100": the share as a whole number of times in 100. */
export const in100 = (share: number) => Math.round(share * 100);
