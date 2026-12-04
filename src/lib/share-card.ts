import { totals } from "./depth.ts";
import { day, usd } from "./format.ts";
import type { Snapshot } from "./types.ts";

/**
 * What the home share card says. Pure: the image route reads the snapshot and draws whatever this returns.
 * Every figure comes from the same snapshot (public/data/latest.json) and the same totals() the home headline uses.
 */
export type HomeCard =
  | {
      kind: "live";
      /** Sum of the tokens' CoinGecko market caps, through usd() like the home h1 (5,971,476,084 prints "$6B"). */
      paper: string;
      /** Sum of their Real Depth at 5% (one Jupiter-quoted sale each), through usd() (4,039,000 prints "$4M"). */
      real: string;
      tokens: number;
      /** The day the snapshot finished, date only: "4 Dec 2026". */
      sounded: string;
      /** Side of the small square when the big one is 1 unit: areas are in proportion to the two sums. */
      realSide: number;
    }
  | { kind: "fallback" };

/** Below this many pixels the small square would vanish at feed size, so the card would no longer be drawn to scale. */
export const MIN_REAL_PX = 4;

export function homeCard(s: Snapshot | null): HomeCard {
  if (!s || !Array.isArray(s.tokens) || s.tokens.length === 0) return { kind: "fallback" };
  const t = totals(s.tokens);
  const ok = (n: number) => Number.isFinite(n) && n > 0;
  if (!ok(t.marketCapUsd) || !ok(t.depth5Usd) || t.depth5Usd >= t.marketCapUsd || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s.finishedAt ?? "")) {
    return { kind: "fallback" };
  }
  return {
    kind: "live",
    paper: usd(t.marketCapUsd),
    real: usd(t.depth5Usd),
    tokens: t.tokens,
    sounded: day(s.finishedAt.slice(0, 10)),
    realSide: Math.sqrt(t.ratio5),
  };
}

/** Alt text that says what this card actually shows: the figures and date when live, none on the fallback. */
export function homeCardAlt(card: HomeCard): string {
  if (card.kind === "fallback") {
    return "Real Depth Index: On paper. To a seller. Solana's largest tokens, sounded every six hours. A large outlined square with a sounding line dropping into it.";
  }
  const date = card.sounded.replace(/\s/g, " ");
  return `Real Depth Index, ${date}: ${card.paper} on paper, ${card.real} real. Solana's ${card.tokens} largest tokens, one sale each, max 5% loss. A tiny solid square inside a large outlined one, areas to scale.`;
}

/** Pixel side of the small square for a big square of `bigPx`, and whether that is still true to scale. */
export function realSquare(realSide: number, bigPx: number): { px: number; toScale: boolean } {
  const exact = realSide * bigPx;
  return exact >= MIN_REAL_PX ? { px: Math.round(exact * 10) / 10, toScale: true } : { px: MIN_REAL_PX, toScale: false };
}
