import { describe, expect, it } from "vitest";
import { band, depthAt, depthOf, depthRatio, isCapped, LADDER_USD, ranks, rawForUsd, totals } from "./depth.ts";
import type { Sounding, TokenSnapshot } from "./types.ts";

const s = (usd: number, kept: number): Sounding => ({ usd, amountRaw: "1", outUsdc: usd * kept, kept, route: ["X"], at: "" });

const tok = (id: string, mcap: number, d5: number | null): TokenSnapshot => ({
  id,
  symbol: id.toUpperCase(),
  name: id,
  mint: "m",
  decimals: 6,
  image: null,
  marketCapUsd: mcap,
  priceUsd: 1,
  marketCapRank: null,
  priceUpdatedAt: null,
  sector: "Other",
  multichain: false,
  soundings: [],
  depth: { d2: null, d5, d10: null },
  capped: false,
  problem: null,
});

describe("rawForUsd", () => {
  it("converts USD to raw units at the price", () => {
    expect(rawForUsd(1000, 0.5, 6)).toBe("2000000000");
    expect(rawForUsd(1000, 2, 9)).toBe("500000000000");
  });
  it("stays exact beyond 2^53 (BONK-sized amounts)", () => {
    // $50M at $0.00001 with 5 decimals = 5e12 tokens = 5e17 raw
    expect(rawForUsd(50_000_000, 0.00001, 5)).toBe("500000000000000000");
  });
  it("returns 0 for bad input instead of throwing", () => {
    expect(rawForUsd(1000, 0, 6)).toBe("0");
    expect(rawForUsd(-1, 1, 6)).toBe("0");
    expect(rawForUsd(1000, 1, 1.5)).toBe("0");
  });
});

describe("depthAt", () => {
  it("takes the largest quoted sale that kept enough", () => {
    const ladder = [s(1e3, 0.999), s(2e3, 0.99), s(5e3, 0.97), s(1e4, 0.93), s(2e4, 0.85)];
    expect(depthAt(ladder, 0.02)).toBe(2e3);
    expect(depthAt(ladder, 0.05)).toBe(5e3);
    expect(depthAt(ladder, 0.1)).toBe(1e4);
  });
  it("is null when even the smallest sale lost too much", () => {
    expect(depthAt([s(1e3, 0.85)], 0.05)).toBeNull();
    expect(depthAt([], 0.05)).toBeNull();
  });
  it("never counts a lucky larger quote after a failure", () => {
    expect(depthAt([s(1e3, 0.99), s(2e3, 0.9), s(5e3, 0.99)], 0.05)).toBe(1e3);
  });
  it("does not depend on the order quotes are stored in", () => {
    expect(depthAt([s(5e3, 0.9), s(1e3, 0.99), s(2e3, 0.98)], 0.05)).toBe(2e3);
  });
  it("treats a size with no route (kept 0) as a failure", () => {
    expect(depthOf([s(1e3, 0.99), { ...s(2e3, 0), noRoute: true }])).toEqual({ d2: 1e3, d5: 1e3, d10: 1e3 });
  });
});

describe("isCapped", () => {
  it("is true only when the top of the ladder still kept ≥90%", () => {
    const all = LADDER_USD.map((u) => s(u, 0.95));
    expect(isCapped(all)).toBe(true);
    expect(isCapped([...all.slice(0, -1), s(LADDER_USD[LADDER_USD.length - 1], 0.8)])).toBe(false);
    expect(isCapped(all.slice(0, 3))).toBe(false);
  });
});

describe("totals, ratio, bands, ranks", () => {
  const ts = [tok("a", 1_000_000_000, 1_000_000), tok("b", 100_000_000, 50_000), tok("c", 50_000_000, null)];
  it("sums market cap and depth; dry tokens add 0", () => {
    const t = totals(ts);
    expect(t.marketCapUsd).toBe(1_150_000_000);
    expect(t.depth5Usd).toBe(1_050_000);
    expect(t.ratio5).toBeCloseTo(1_050_000 / 1_150_000_000);
    expect(t.dry5).toBe(1);
  });
  it("depth ratio is Real Depth at 5% over market cap", () => {
    expect(depthRatio(ts[0])).toBe(0.001);
    expect(depthRatio(ts[2])).toBe(0);
    expect(depthRatio(tok("z", 0, 100))).toBeNull();
  });
  it("bands by decade", () => {
    expect(band(0.001, 1)).toBe("deep");
    expect(band(0.0005, 1)).toBe("moderate");
    expect(band(0.00005, 1)).toBe("shallow");
    expect(band(0, null)).toBe("dry");
  });
  it("ranks by market cap and by depth", () => {
    const r = ranks([tok("small-deep", 10, 5), tok("big-shallow", 100, 1), tok("dry", 50, null)]);
    expect(r.get("big-shallow")).toEqual({ cap: 1, depth: 2 });
    expect(r.get("small-deep")).toEqual({ cap: 3, depth: 1 });
    expect(r.get("dry")).toEqual({ cap: 2, depth: 3 });
  });
});
