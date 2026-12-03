import { describe, expect, it } from "vitest";
import { mergeIndex, slotOf, venuesOf } from "./record.ts";
import type { SnapshotIndexEntry } from "./types.ts";

describe("slotOf", () => {
  it("puts a time in its six-hour UTC slot", () => {
    expect(slotOf("2026-12-03T00:04:50.785Z")).toBe("2026-12-03T00");
    expect(slotOf("2026-12-03T05:59:59.000Z")).toBe("2026-12-03T00");
    expect(slotOf("2026-12-03T06:00:00.000Z")).toBe("2026-12-03T06");
    expect(slotOf("2026-12-02T17:29:44.626Z")).toBe("2026-12-02T12");
    expect(slotOf("2026-12-02T23:30:00.000Z")).toBe("2026-12-02T18");
  });
});

describe("mergeIndex", () => {
  const e = (slot: string, depth5Usd = 1): SnapshotIndexEntry => ({
    date: slot.slice(0, 10), slot, at: `${slot}:00:00Z`, file: `snapshots/${slot}.json`,
    tokens: 50, marketCapUsd: 1, depth2Usd: 1, depth5Usd, depth10Usd: 1, dry5: 0, reserveUsd: null,
  });
  it("replaces a re-run of the same slot and keeps the rest in order", () => {
    const out = mergeIndex([e("2026-12-03T00"), e("2026-12-02T12")], e("2026-12-03T00", 9));
    expect(out.map((x) => [x.slot, x.depth5Usd])).toEqual([["2026-12-02T12", 1], ["2026-12-03T00", 9]]);
  });
});

describe("venuesOf", () => {
  const MINT = "TOKEN";
  it("keeps only steps that sell the token itself, merged by venue, as shares", () => {
    const plan = [
      { percent: 60, swapInfo: { label: "Meteora DLMM", inputMint: MINT } },
      { percent: 30, swapInfo: { label: "Whirlpool", inputMint: MINT } },
      { percent: 10, swapInfo: { label: "Meteora DLMM", inputMint: MINT } },
      { percent: 100, swapInfo: { label: "BisonFi", inputMint: "SOL" } },
    ];
    expect(venuesOf(plan, MINT)).toEqual([
      { label: "Meteora DLMM", share: 0.7 },
      { label: "Whirlpool", share: 0.3 },
    ]);
  });
  it("returns nothing when no step sells the token", () => {
    expect(venuesOf([{ percent: 100, swapInfo: { label: "X", inputMint: "SOL" } }], MINT)).toEqual([]);
  });
});
