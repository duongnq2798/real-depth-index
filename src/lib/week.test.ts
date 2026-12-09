import { describe, expect, it } from "vitest";
import type { Snapshot, SnapshotIndexEntry, TokenSnapshot } from "./types.ts";
import { tokenRun, weekOf } from "./week.ts";

const tok = (id: string, d5: number | null, error = false): TokenSnapshot => ({
  id,
  symbol: id.toUpperCase(),
  name: id,
  mint: `${id}-mint`,
  decimals: 6,
  image: null,
  marketCapUsd: 1e8,
  priceUsd: 1,
  marketCapRank: null,
  priceUpdatedAt: null,
  sector: "Meme",
  multichain: false,
  soundings: [],
  depth: { d2: null, d5, d10: null },
  capped: false,
  problem: error ? { kind: "error", message: "x" } : null,
});

const snap = (slot: string, tokens: TokenSnapshot[]): Snapshot => ({
  version: 2,
  date: slot.slice(0, 10),
  slot,
  startedAt: `${slot}:00:00.000Z`,
  finishedAt: `${slot}:01:00.000Z`,
  method: { universe: "", size: 50, ladderUsd: [], stopBelowKept: 0.9, quote: { endpoint: "", outputMint: "", slippageBps: 100, swapMode: "ExactIn" }, prices: { endpoint: "" } },
  benchmark: null,
  tokens,
  excluded: [],
  calls: { coingecko: 0, jupiter: 0 },
});

const entry = (slot: string, mcap: number, d5: number): SnapshotIndexEntry => ({
  date: slot.slice(0, 10),
  slot,
  at: `${slot}:00:00.000Z`,
  file: `snapshots/${slot}.json`,
  tokens: 3,
  marketCapUsd: mcap,
  depth2Usd: 0,
  depth5Usd: d5,
  depth10Usd: 0,
  dry5: 0,
  reserveUsd: null,
});

const slots = ["2026-12-03T00", "2026-12-03T06", "2026-12-03T12", "2026-12-03T18"];
const entries = [entry(slots[0], 1000, 100), entry(slots[1], 1010, 80), entry(slots[2], 1000, 100), entry(slots[3], 900, 95)];
const snaps = [
  snap(slots[0], [tok("steady", 50_000), tok("blink", 1_000), tok("dry", null), tok("gone", 5_000), tok("glitch", 2_000)]),
  snap(slots[1], [tok("steady", 50_000), tok("blink", null), tok("dry", null), tok("gone", 5_000), tok("glitch", 2_000, true)]),
  snap(slots[2], [tok("steady", 50_000), tok("blink", 100_000), tok("dry", null), tok("gone", 5_000), tok("glitch", 2_000)]),
  snap(slots[3], [tok("steady", 50_000), tok("blink", 2_000), tok("dry", null), tok("glitch", 2_000)]),
];

describe("weekOf", () => {
  const w = weekOf(entries, snaps)!;

  it("reads the totals from the index", () => {
    expect(w.count).toBe(4);
    expect(w.mcap).toMatchObject({ first: 1000, last: 900 });
    expect(w.depth).toMatchObject({ first: 100, last: 95, low: { slot: slots[1], usd: 80 }, high: { slot: slots[0], usd: 100 } });
    expect(w.series[3]).toEqual({ slot: slots[3], mcap: 90, depth: 95 });
  });

  it("counts big swings and the median step", () => {
    // depth steps: 20%, 25%, 5% → 2 big, median 20%; mcap steps: 1%, ~0.99%, 10% → 1 big.
    expect(w.depth.bigSteps).toBe(2);
    expect(w.depth.medianStep).toBeCloseTo(0.2);
    expect(w.mcap.bigSteps).toBe(1);
  });

  it("tracks only tokens sounded in every snapshot without error", () => {
    expect(w.tracked).toBe(3); // steady, blink, dry; "gone" left, "glitch" had an error
  });

  it("separates flickering, steady and dry tokens", () => {
    expect(w.flicker.map((t) => [t.symbol, t.changes, t.low, t.high, t.dry])).toEqual([["BLINK", 3, null, 100_000, 1]]);
    expect(w.steady.map((t) => [t.symbol, t.now])).toEqual([["STEADY", 50_000]]);
    expect(w.steadyCount).toBe(1);
    expect(w.dryAll.map((t) => t.symbol)).toEqual(["DRY"]);
  });

  it("needs two soundings", () => {
    expect(weekOf(entries.slice(0, 1), snaps.slice(0, 1))).toBeNull();
  });
});

describe("tokenRun", () => {
  const p = (slot: string, d5: number | null, marketCapUsd = 1e8) => ({ slot, d5, marketCapUsd });

  it("needs two soundings", () => {
    expect(tokenRun([p("2026-12-02T00", 1000)], 1)).toBeNull();
  });

  it("counts changes, dry soundings and the first time each extreme was reached", () => {
    const r = tokenRun(
      [p("2026-12-02T00", 50_000, 1e8), p("2026-12-02T06", 50_000), p("2026-12-02T12", null), p("2026-12-02T18", 100_000), p("2026-12-03T00", 25_000), p("2026-12-03T06", 100_000, 8e7)],
      7,
    )!;
    expect(r.count).toBe(6);
    expect(r.total).toBe(7);
    expect(r.changes).toBe(4);
    expect(r.dry).toBe(1);
    expect(r.low).toEqual({ slot: "2026-12-03T00", usd: 25_000 });
    expect(r.high).toEqual({ slot: "2026-12-02T18", usd: 100_000 });
    expect(r.depth).toEqual({ first: 50_000, last: 100_000 });
    expect(r.mcap).toEqual({ first: 1e8, last: 8e7 });
    expect(r.firstSlot).toBe("2026-12-02T00");
    expect(r.lastSlot).toBe("2026-12-03T06");
  });

  it("a token that never had depth has no low or high", () => {
    const r = tokenRun([p("2026-12-02T00", null), p("2026-12-02T06", null)], 2)!;
    expect(r).toMatchObject({ changes: 0, dry: 2, low: null, high: null });
  });
});
