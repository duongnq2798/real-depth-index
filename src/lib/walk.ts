import { totals, type Totals } from "./depth.ts";
import { walkthrough, type Walkthrough } from "./insights.ts";
import type { Snapshot, Sounding } from "./types.ts";

/**
 * One sounding, start to finish, for the how-it-works page. Every field is read from a stored snapshot: its own
 * timestamps, the quotes it recorded, its call counts and its exclusions. Nothing here is a typical or example value.
 */

export interface SetAside {
  /** "Liquid-staked SOL", "Stablecoin", … in the order of how many coins each covers. */
  kind: string;
  n: number;
}

export interface SoundingLog {
  startedAt: string;
  finishedAt: string;
  /** Whole run, start to file written. */
  seconds: number;
  firstQuoteAt: string;
  lastQuoteAt: string;
  quoteSeconds: number;
  /** Quotes recorded (index tokens and the benchmark), and how many tokens they cover. */
  quotes: number;
  tokensQuoted: number;
  /** Tokens Jupiter found no route for at all, and tokens whose quoting failed in this run. */
  noRoute: number;
  failed: number;
  coingeckoCalls: number;
  index: number;
  /** Coins larger than the smallest index member that were left out, SOL itself not counted. */
  setAside: number;
  /** Of those, how many have another chain as their primary platform, and the commonest of those chains (CoinGecko platform ids). */
  otherChain: number;
  chains: string[];
  /** The rest, by kind. */
  kinds: SetAside[];
  example: (Walkthrough & { rungs: Sounding[] }) | null;
  totals: Totals;
}

const OTHER_CHAIN = /^Primary platform is (.+), not Solana/;
const SOL_ITSELF = /^SOL itself/;

/** "Stablecoin: designed to hold $1, …" → "Stablecoin". */
const kindOf = (reason: string) => reason.split(":")[0].trim();

export function soundingLog(s: Snapshot): SoundingLog {
  const all = [...s.tokens, ...(s.benchmark ? [s.benchmark] : [])];
  const ats = all.flatMap((t) => t.soundings.map((x) => x.at)).sort();
  const firstQuoteAt = ats[0] ?? s.startedAt;
  const lastQuoteAt = ats.at(-1) ?? s.finishedAt;
  const secs = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 1000);

  const left = s.excluded.filter((e) => !SOL_ITSELF.test(e.reason));
  const otherChain = left.filter((e) => OTHER_CHAIN.test(e.reason)).length;
  const byKind = new Map<string, number>();
  for (const e of left) {
    if (OTHER_CHAIN.test(e.reason)) continue;
    const k = kindOf(e.reason);
    byKind.set(k, (byKind.get(k) ?? 0) + 1);
  }
  const byChain = new Map<string, number>();
  for (const e of left) {
    const m = OTHER_CHAIN.exec(e.reason);
    if (m) byChain.set(m[1], (byChain.get(m[1]) ?? 0) + 1);
  }
  const chains = [...byChain.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([c]) => c);
  const kinds = [...byKind.entries()].map(([kind, n]) => ({ kind, n })).sort((a, b) => b.n - a.n || a.kind.localeCompare(b.kind));

  // The walkthrough reads a ladder smallest sale first; stored files are in that order, but it is not assumed here.
  const w = walkthrough(s.tokens.map((t) => ({ ...t, soundings: [...t.soundings].sort((a, b) => a.usd - b.usd) })));
  const example = w ? { ...w, rungs: w.t.soundings } : null;

  return {
    startedAt: s.startedAt,
    finishedAt: s.finishedAt,
    seconds: secs(s.startedAt, s.finishedAt),
    firstQuoteAt,
    lastQuoteAt,
    quoteSeconds: secs(firstQuoteAt, lastQuoteAt),
    quotes: ats.length,
    tokensQuoted: all.filter((t) => t.soundings.length > 0).length,
    noRoute: all.filter((t) => t.problem?.kind === "no-route").length,
    failed: all.filter((t) => t.problem?.kind === "error").length,
    coingeckoCalls: s.calls.coingecko,
    index: s.tokens.length,
    setAside: left.length,
    otherChain,
    chains,
    kinds,
    example,
    totals: totals(s.tokens),
  };
}

/** The next scheduled slot after a snapshot's own: slots run at 00:30, 06:30, 12:30 and 18:30 UTC. */
export function nextSlotAfter(slot: string): string {
  const d = new Date(`${slot}:30:00.000Z`);
  d.setUTCHours(d.getUTCHours() + 6);
  return d.toISOString();
}
