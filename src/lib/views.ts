/**
 * Views computed from snapshot files: sectors, venues, reported vs usable liquidity, movers between snapshots.
 * Every number here is arithmetic on recorded quotes and CoinGecko facts; nothing is typed by hand.
 */
import { depthRatio, ranks, totals } from "./depth.ts";
import type { Snapshot, TokenSnapshot } from "./types.ts";

export interface SectorRow {
  sector: string;
  tokens: number;
  marketCapUsd: number;
  depth5Usd: number;
  /** depth5Usd ÷ marketCapUsd. */
  ratio5: number | null;
  dry5: number;
  ids: string[];
}

/** Index tokens grouped by sector, largest market cap first; "Other" last. */
export function bySector(tokens: TokenSnapshot[]): SectorRow[] {
  const groups = new Map<string, TokenSnapshot[]>();
  for (const t of tokens) groups.set(t.sector, [...(groups.get(t.sector) ?? []), t]);
  return [...groups]
    .map(([sector, ts]) => {
      const tt = totals(ts);
      return { sector, tokens: ts.length, marketCapUsd: tt.marketCapUsd, depth5Usd: tt.depth5Usd, ratio5: tt.ratio5, dry5: tt.dry5, ids: ts.map((t) => t.id) };
    })
    .sort((a, b) => (a.sector === "Other" ? 1 : 0) - (b.sector === "Other" ? 1 : 0) || b.marketCapUsd - a.marketCapUsd);
}

export interface VenueRow {
  label: string;
  /** Real Depth at 5% carried by this venue: each token's depth-sized sale × the share of it routed here on the first hop. */
  depth5Usd: number;
  /** Tokens whose depth-sized sale touched this venue. */
  tokens: number;
  /** Tokens for which this venue carried the largest share. */
  leads: number;
}

export interface VenueView {
  rows: VenueRow[];
  /** Sum of Real Depth at 5% with a recorded venue split. */
  attributedUsd: number;
  /** Real Depth at 5% from quotes recorded before venue splits were stored. */
  unattributedUsd: number;
}

/** The sounding at a token's Real Depth at 5%: the largest sale that kept 95%. */
export function depthSounding(t: TokenSnapshot) {
  return t.depth.d5 ? t.soundings.find((s) => s.usd === t.depth.d5) : undefined;
}

export function byVenue(tokens: TokenSnapshot[]): VenueView {
  const rows = new Map<string, VenueRow>();
  let attributedUsd = 0;
  let unattributedUsd = 0;
  for (const t of tokens) {
    const s = depthSounding(t);
    if (!s) continue;
    if (!s.venues?.length) {
      unattributedUsd += s.usd;
      continue;
    }
    attributedUsd += s.usd;
    const lead = s.venues[0].label;
    for (const v of s.venues) {
      const r = rows.get(v.label) ?? { label: v.label, depth5Usd: 0, tokens: 0, leads: 0 };
      r.depth5Usd += s.usd * v.share;
      r.tokens += 1;
      if (v.label === lead) r.leads += 1;
      rows.set(v.label, r);
    }
  }
  return {
    rows: [...rows.values()].map((r) => ({ ...r, depth5Usd: Math.round(r.depth5Usd) })).sort((a, b) => b.depth5Usd - a.depth5Usd || a.label.localeCompare(b.label)),
    attributedUsd,
    unattributedUsd,
  };
}

export interface LiquidityRow {
  t: TokenSnapshot;
  reserveUsd: number;
  depth5Usd: number;
  /** depth5Usd ÷ reserveUsd: how much of the reported pool liquidity one sale can use while keeping 95%. */
  usable: number;
}

export interface LiquidityView {
  rows: LiquidityRow[];
  reserveUsd: number;
  depth5Usd: number;
  usable: number | null;
  /** The largest reported reserve whose usable share is in the bottom half: big pools, thin sale. */
  thinnest: LiquidityRow | null;
  /** The highest usable share. */
  fullest: LiquidityRow | null;
}

/** CoinGecko's reported pool reserves against the one sale Jupiter quotes at 5%. Tokens without a reserve are left out. */
export function reportedVsUsable(tokens: TokenSnapshot[]): LiquidityView {
  const rows: LiquidityRow[] = [];
  for (const t of tokens) {
    const r = t.onchain?.reserveUsd;
    if (!r || r <= 0 || t.problem) continue;
    const d5 = t.depth.d5 ?? 0;
    rows.push({ t, reserveUsd: r, depth5Usd: d5, usable: d5 / r });
  }
  rows.sort((a, b) => b.reserveUsd - a.reserveUsd);
  const reserveUsd = rows.reduce((a, r) => a + r.reserveUsd, 0);
  const depth5Usd = rows.reduce((a, r) => a + r.depth5Usd, 0);
  const byUsable = [...rows].sort((a, b) => a.usable - b.usable);
  const median = byUsable.length ? byUsable[Math.floor(byUsable.length / 2)].usable : 0;
  const thinnest = rows.find((r) => r.usable < median) ?? null;
  const fullest = byUsable.at(-1) ?? null;
  return { rows, reserveUsd, depth5Usd, usable: reserveUsd > 0 ? depth5Usd / reserveUsd : null, thinnest, fullest };
}

export type MoveKind = "deeper" | "shallower" | "same" | "dried" | "refloated";

export interface Move {
  t: TokenSnapshot;
  before: TokenSnapshot;
  kind: MoveKind;
  /** now ÷ before for Real Depth at 5%; null when either side is zero. */
  factor: number | null;
  rankNow: number;
  rankBefore: number;
}

export interface Movers {
  moves: Move[];
  /** Tokens that rose or fell, largest change first (refloated and dried first, then by |log factor|). */
  changed: Move[];
  joined: TokenSnapshot[];
  left: TokenSnapshot[];
  depth5Now: number;
  depth5Before: number;
  marketCapNow: number;
  marketCapBefore: number;
}

export function moveKind(now: number | null, before: number | null): MoveKind {
  const a = now ?? 0;
  const b = before ?? 0;
  if (a === b) return "same";
  if (b === 0) return "refloated";
  if (a === 0) return "dried";
  return a > b ? "deeper" : "shallower";
}

/** What changed between two snapshots of the index. Ranks are by Real Depth at 5% within each snapshot. */
export function movers(now: Snapshot, before: Snapshot): Movers {
  const rNow = ranks(now.tokens);
  const rBefore = ranks(before.tokens);
  const old = new Map(before.tokens.map((t) => [t.id, t]));
  const moves: Move[] = [];
  for (const t of now.tokens) {
    const b = old.get(t.id);
    if (!b || t.problem?.kind === "error" || b.problem?.kind === "error") continue;
    const kind = moveKind(t.depth.d5, b.depth.d5);
    const factor = t.depth.d5 && b.depth.d5 ? t.depth.d5 / b.depth.d5 : null;
    moves.push({ t, before: b, kind, factor, rankNow: rNow.get(t.id)!.depth, rankBefore: rBefore.get(t.id)!.depth });
  }
  const weight = (m: Move) => (m.kind === "dried" || m.kind === "refloated" ? 100 : Math.abs(Math.log(m.factor ?? 1)));
  const changed = moves.filter((m) => m.kind !== "same").sort((a, b) => weight(b) - weight(a) || b.t.marketCapUsd - a.t.marketCapUsd);
  const ids = new Set(now.tokens.map((t) => t.id));
  const tn = totals(now.tokens);
  const tb = totals(before.tokens);
  return {
    moves,
    changed,
    joined: now.tokens.filter((t) => !old.has(t.id)),
    left: before.tokens.filter((t) => !ids.has(t.id)),
    depth5Now: tn.depth5Usd,
    depth5Before: tb.depth5Usd,
    marketCapNow: tn.marketCapUsd,
    marketCapBefore: tb.marketCapUsd,
  };
}

/** The share of market cap one sale can take, for the table's sort. */
export const shareOfCap = (t: TokenSnapshot) => depthRatio(t);
