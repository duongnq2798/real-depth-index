/** Pure helpers the snapshot script uses to record a run. Kept here so they are unit-tested. */
import { totals } from "./depth.ts";
import type { Snapshot, SnapshotIndexEntry, VenueShare } from "./types.ts";

/** Snapshots run every six hours; each belongs to the UTC slot it started in. */
export const SLOT_HOURS = 6;

/** "2026-12-03T06" for any time from 06:00 to 11:59 UTC on 3 Dec 2026. */
export function slotOf(iso: string): string {
  const d = new Date(iso);
  const h = Math.floor(d.getUTCHours() / SLOT_HOURS) * SLOT_HOURS;
  return `${d.toISOString().slice(0, 10)}T${String(h).padStart(2, "0")}`;
}

export function slotOfSnapshot(s: Pick<Snapshot, "slot" | "startedAt">): string {
  return s.slot ?? slotOf(s.startedAt);
}

export function indexEntry(s: Snapshot, file: string): SnapshotIndexEntry {
  const t = totals(s.tokens);
  const reserves = s.tokens.map((x) => x.onchain?.reserveUsd).filter((x): x is number => typeof x === "number");
  return {
    date: s.date,
    slot: slotOfSnapshot(s),
    at: s.startedAt,
    file,
    tokens: t.tokens,
    marketCapUsd: Math.round(t.marketCapUsd),
    depth2Usd: t.depth2Usd,
    depth5Usd: t.depth5Usd,
    depth10Usd: t.depth10Usd,
    dry5: t.dry5,
    reserveUsd: reserves.length ? Math.round(reserves.reduce((a, b) => a + b, 0)) : null,
  };
}

/** Replace any entry for the same slot, keep the rest, oldest first. */
export function mergeIndex(prev: SnapshotIndexEntry[], entry: SnapshotIndexEntry): SnapshotIndexEntry[] {
  return [...prev.filter((e) => e.slot !== entry.slot), entry].sort((a, b) => a.slot.localeCompare(b.slot));
}

interface RouteStep {
  percent?: number | null;
  swapInfo: { label?: string; inputMint?: string };
}

/**
 * Where the token itself was sold: Jupiter route steps whose input is the token, by venue label, as a share
 * of the input. A split route lists one step per venue with its percent; a multi-hop route's later hops
 * sell an intermediate token (SOL, USDC…) and are left out.
 */
export function venuesOf(routePlan: RouteStep[], mint: string): VenueShare[] {
  const byLabel = new Map<string, number>();
  for (const r of routePlan) {
    if (r.swapInfo.inputMint !== mint) continue;
    const label = r.swapInfo.label || "Unknown venue";
    byLabel.set(label, (byLabel.get(label) ?? 0) + (r.percent ?? 0));
  }
  const sum = [...byLabel.values()].reduce((a, b) => a + b, 0);
  if (!(sum > 0)) return [];
  return [...byLabel]
    .map(([label, p]) => ({ label, share: Math.round((p / sum) * 1e4) / 1e4 }))
    .sort((a, b) => b.share - a.share || a.label.localeCompare(b.label));
}
