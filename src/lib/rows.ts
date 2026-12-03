import type { IndexRow } from "../components/index-table.tsx";
import { band, depthRatio, ranks } from "./depth.ts";
import type { Snapshot } from "./types.ts";
import { moveKind } from "./views.ts";

/** The index table's rows: every number from the snapshot (and the one before it, for the change column). */
export function indexRows(s: Snapshot, before: Snapshot | null): IndexRow[] {
  const r = ranks(s.tokens);
  const old = new Map((before?.tokens ?? []).map((t) => [t.id, t]));
  return s.tokens.map((t) => {
    const b = old.get(t.id);
    const ratio = depthRatio(t);
    const reserve = t.onchain?.reserveUsd ?? null;
    let move: IndexRow["move"] = null;
    if (before && !b) move = "new";
    else if (b && t.problem?.kind !== "error" && b.problem?.kind !== "error")
      move = { kind: moveKind(t.depth.d5, b.depth.d5), factor: t.depth.d5 && b.depth.d5 ? t.depth.d5 / b.depth.d5 : null };
    return {
      id: t.id,
      symbol: t.symbol,
      name: t.name,
      sector: t.sector,
      marketCapUsd: t.marketCapUsd,
      capRank: r.get(t.id)!.cap,
      depthRank: r.get(t.id)!.depth,
      d2: t.depth.d2,
      d5: t.depth.d5,
      d10: t.depth.d10,
      share: ratio,
      band: band(ratio, t.depth.d5),
      reserveUsd: reserve,
      usable: reserve && reserve > 0 && !t.problem ? (t.depth.d5 ?? 0) / reserve : null,
      holders: t.onchain?.holders ?? null,
      move,
    };
  });
}
