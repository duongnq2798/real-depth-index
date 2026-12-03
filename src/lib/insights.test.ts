import { describe, expect, it } from "vitest";
import { findings, ordinal, walkthrough } from "./insights.ts";
import type { TokenSnapshot } from "./types.ts";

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

describe("findings", () => {
  const ts = [tok("big", 1000, 50), tok("mid", 500, 200), tok("small", 100, 100), tok("tiny", 50, 300), tok("dry", 80, null)];
  const f = findings(ts);
  it("finds the token that climbs most from market-cap rank to depth rank", () => {
    expect(f.climber?.t.id).toBe("tiny");
    expect(f.climber).toMatchObject({ capRank: 5, depthRank: 1 });
  });
  it("finds the token that sinks most", () => {
    expect(f.sinker?.t.id).toBe("big");
    expect(f.sinker).toMatchObject({ capRank: 1, depthRank: 4 });
  });
  it("falls back to the widest upset overall when no fresh pair exists", () => {
    // Without tiny (climber) and big (sinker), no smaller token out-sells a bigger one.
    expect(f.upset).toMatchObject({ small: { id: "tiny" }, big: { id: "big" }, sizeMultiple: 20 });
  });
  it("prefers an upset with fresh names when one exists", () => {
    const g = findings([tok("big", 1000, 50), tok("mid", 600, 40), tok("small", 100, 100), tok("tiny", 50, 300)]);
    expect(g.climber?.t.id).toBe("tiny");
    expect(g.sinker?.t.id).toBe("big");
    expect(g.upset).toMatchObject({ small: { id: "small" }, big: { id: "mid" }, sizeMultiple: 6 });
  });
  it("lists dry tokens and the largest token", () => {
    expect(f.dry.map((t) => t.id)).toEqual(["dry"]);
    expect(f.largest?.t.id).toBe("big");
    expect(f.largest?.ratio).toBe(0.05);
  });
  it("handles an empty snapshot", () => {
    expect(findings([])).toEqual({ climber: null, sinker: null, upset: null, dry: [], largest: null });
  });
});

describe("ordinal", () => {
  it.each([
    [1, "1st"],
    [2, "2nd"],
    [3, "3rd"],
    [4, "4th"],
    [11, "11th"],
    [12, "12th"],
    [13, "13th"],
    [21, "21st"],
    [42, "42nd"],
  ])("%i → %s", (n, s) => expect(ordinal(n)).toBe(s));
});

describe("walkthrough", () => {
  const q = (usd: number, kept: number) => ({ usd, amountRaw: "1", outUsdc: usd * kept, kept, route: [], at: "t" });
  const withQuotes = (id: string, mcap: number, d5: number | null, quotes: Array<[number, number]>): TokenSnapshot => ({
    ...tok(id, mcap, d5),
    soundings: quotes.map(([u, k]) => q(u, k)),
  });
  const a = withQuotes("a", 900, 2000, [[1000, 0.99], [2000, 0.96], [5000, 0.9]]);
  const bonk = withQuotes("bonk", 500, 1000, [[1000, 0.97], [2000, 0.93]]);
  it("prefers the named token and pairs its Real Depth quote with the next one up", () => {
    const w = walkthrough([a, bonk]);
    expect(w?.t.id).toBe("bonk");
    expect(w?.pass.usd).toBe(1000);
    expect(w?.fail.usd).toBe(2000);
  });
  it("falls back to the largest token with a passing and a failing quote", () => {
    const w = walkthrough([a, withQuotes("bonk", 500, null, [[1000, 0.5]])]);
    expect(w?.t.id).toBe("a");
    expect(w?.fail.kept).toBeLessThan(0.95);
  });
  it("returns null when no token has both quotes", () => {
    expect(walkthrough([withQuotes("x", 1, 1000, [[1000, 0.99]])])).toBeNull();
  });
});
