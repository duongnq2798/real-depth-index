import { depthRatio, ranks } from "./depth.ts";
import type { TokenSnapshot } from "./types.ts";

/**
 * Findings computed from one snapshot. The page writes sentences around these values; it never types a number.
 */
export interface Findings {
  /** The token whose depth rank beats its market-cap rank by the most places. */
  climber: { t: TokenSnapshot; capRank: number; depthRank: number } | null;
  /** The token whose depth rank trails its market-cap rank by the most places. */
  sinker: { t: TokenSnapshot; capRank: number; depthRank: number } | null;
  /** A smaller token that takes a bigger single sale than a much larger one (largest size gap). */
  upset: { small: TokenSnapshot; big: TokenSnapshot; sizeMultiple: number } | null;
  /** Tokens where not even a $1k sale kept 95%, largest first. */
  dry: TokenSnapshot[];
  /** Largest token by market cap and its depth ratio. */
  largest: { t: TokenSnapshot; ratio: number | null } | null;
}

export function findings(tokens: TokenSnapshot[]): Findings {
  const r = ranks(tokens);
  let climber: Findings["climber"] = null;
  let sinker: Findings["sinker"] = null;
  for (const t of tokens) {
    const { cap, depth } = r.get(t.id)!;
    if (t.depth.d5 === null) continue;
    if (cap - depth > 0 && (!climber || cap - depth > climber.capRank - climber.depthRank)) climber = { t, capRank: cap, depthRank: depth };
    if (depth - cap > 0 && (!sinker || depth - cap > sinker.depthRank - sinker.capRank)) sinker = { t, capRank: cap, depthRank: depth };
  }

  // Prefer an upset that names other tokens than the climber, so three findings tell three stories.
  const upsetAmong = (pool: TokenSnapshot[]) => {
    let best: Findings["upset"] = null;
    for (const small of pool) {
      for (const big of pool) {
        if (small.depth.d5 === null || big.marketCapUsd <= small.marketCapUsd) continue;
        if (small.depth.d5 <= (big.depth.d5 ?? 0)) continue;
        const m = big.marketCapUsd / small.marketCapUsd;
        if (!best || m > best.sizeMultiple) best = { small, big, sizeMultiple: m };
      }
    }
    return best;
  };
  const used = new Set([climber?.t.id, sinker?.t.id]);
  const upset = upsetAmong(tokens.filter((t) => !used.has(t.id))) ?? upsetAmong(tokens);

  const byCap = [...tokens].sort((a, b) => b.marketCapUsd - a.marketCapUsd);
  return {
    climber,
    sinker,
    upset,
    dry: byCap.filter((t) => t.depth.d5 === null),
    largest: byCap[0] ? { t: byCap[0], ratio: depthRatio(byCap[0]) } : null,
  };
}

export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/**
 * One token walked through the measurement, for readers new to it: what it is worth on paper, the last quote that kept
 * 95¢ per $1 (its Real Depth at 5%) and the next quote up, which didn't. Prefers BONK, a name most readers know; falls
 * back to the largest token that has both quotes. Every number is a stored quote.
 */
export interface Walkthrough {
  t: TokenSnapshot;
  /** The Real Depth rung: kept at least 95%. */
  pass: TokenSnapshot["soundings"][number];
  /** The next rung up: kept less than 95%. */
  fail: TokenSnapshot["soundings"][number];
}

export function walkthrough(tokens: TokenSnapshot[], prefer = "BONK"): Walkthrough | null {
  const of = (t: TokenSnapshot): Walkthrough | null => {
    if (t.depth.d5 === null || t.priceUsd <= 0) return null;
    const i = t.soundings.findIndex((x) => x.usd === t.depth.d5);
    const pass = t.soundings[i];
    const fail = t.soundings[i + 1];
    if (!pass || !fail || pass.kept < 0.95 || fail.kept >= 0.95 || fail.noRoute) return null;
    return { t, pass, fail };
  };
  const byCap = [...tokens].sort((a, b) => b.marketCapUsd - a.marketCapUsd);
  const preferred = byCap.find((t) => t.symbol.toUpperCase() === prefer);
  return (preferred && of(preferred)) ?? byCap.map(of).find((w) => w !== null) ?? null;
}
