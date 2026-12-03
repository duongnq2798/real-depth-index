import { ranks } from "./depth.ts";
import type { Snapshot } from "./types.ts";

/** One row of the site-wide token search: just what the result line shows, from the newest snapshot. */
export interface SearchRow {
  id: string;
  symbol: string;
  name: string;
  marketCapUsd: number;
  /** Real Depth at 5%: the biggest single sale that kept 95¢ per $1; null if not even $1k did. */
  d5: number | null;
  /** Ranks among the index tokens; null for the benchmark (SOL), which is shown but not ranked. */
  capRank: number | null;
  depthRank: number | null;
}

export function searchRows(s: Snapshot): SearchRow[] {
  const r = ranks(s.tokens);
  const rows: SearchRow[] = [...s.tokens]
    .sort((a, b) => b.marketCapUsd - a.marketCapUsd)
    .map((t) => ({
      id: t.id,
      symbol: t.symbol,
      name: t.name,
      marketCapUsd: t.marketCapUsd,
      d5: t.depth.d5,
      capRank: r.get(t.id)?.cap ?? null,
      depthRank: r.get(t.id)?.depth ?? null,
    }));
  if (s.benchmark) {
    const b = s.benchmark;
    rows.unshift({ id: b.id, symbol: b.symbol, name: b.name, marketCapUsd: b.marketCapUsd, d5: b.depth.d5, capRank: null, depthRank: null });
  }
  return rows;
}

const norm = (x: string) => x.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");

/**
 * Tokens matching what the reader typed, best first: exact symbol, symbol prefix, name prefix, then anywhere in the
 * symbol, name or id. Ties keep the input order (largest market cap first). An empty query returns the input as is.
 */
export function matchTokens<T extends { id: string; symbol: string; name: string }>(rows: T[], query: string, limit = 8): T[] {
  const q = norm(query);
  if (!q) return rows.slice(0, limit);
  const score = (r: T) => {
    const sym = norm(r.symbol);
    const name = norm(r.name);
    if (sym === q) return 0;
    if (sym.startsWith(q)) return 1;
    if (name.startsWith(q)) return 2;
    if (sym.includes(q) || name.includes(q) || norm(r.id).includes(q)) return 3;
    return -1;
  };
  return rows
    .map((r, i) => ({ r, i, s: score(r) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => a.s - b.s || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.r);
}
