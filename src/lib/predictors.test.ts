import { describe, expect, it } from "vitest";
import { PREDICTORS, predictorRun, score, scores } from "./predictors.ts";
import type { Snapshot, TokenSnapshot } from "./types.ts";

function tok(id: string, d5: number | null, f: { mcap: number; reserve?: number | null; top10?: number | null; error?: boolean }): TokenSnapshot {
  return {
    id,
    symbol: id.toUpperCase(),
    name: id,
    mint: id,
    decimals: 6,
    image: null,
    marketCapUsd: f.mcap,
    priceUsd: 1,
    marketCapRank: null,
    priceUpdatedAt: null,
    sector: "Meme",
    multichain: false,
    soundings: [],
    depth: { d2: d5, d5, d10: d5 },
    capped: false,
    problem: f.error ? { kind: "error", message: "quote failed" } : null,
    onchain:
      f.reserve === undefined
        ? undefined
        : { reserveUsd: f.reserve, volume24hUsd: null, topPool: null, holders: null, top10Pct: f.top10 ?? null, gtScore: null },
  };
}

const P = (k: string) => PREDICTORS.find((p) => p.key === k)!;

describe("score", () => {
  // Depth order a < b < c. Pools follow it exactly; market cap gets one of three pairs right.
  const tokens = [
    tok("a", 1_000, { mcap: 300, reserve: 10, top10: 90 }),
    tok("b", 5_000, { mcap: 100, reserve: 20, top10: 50 }),
    tok("c", 20_000, { mcap: 200, reserve: 30, top10: 10 }),
  ];

  it("counts the pairs a number orders the same way as depth", () => {
    expect(score(tokens, P("reserve"))).toMatchObject({ pairs: 3, right: 3, share: 1 });
    // a–b wrong (300 > 100 but shallower), a–c wrong, b–c right.
    expect(score(tokens, P("mcap"))).toMatchObject({ pairs: 3, right: 1 });
  });

  it("reads the top-10 share the other way round: less concentrated is the guess for deeper", () => {
    expect(score(tokens, P("top10"))).toMatchObject({ pairs: 3, right: 3 });
  });

  it("leaves out equal depths, equal or missing values, and failed quotes; dry counts as 0", () => {
    const t = [
      tok("dry", null, { mcap: 1, reserve: 1 }),
      tok("same1", 5_000, { mcap: 2, reserve: 2 }),
      tok("same2", 5_000, { mcap: 3, reserve: null }),
      tok("err", null, { mcap: 9, reserve: 9, error: true }),
    ];
    // reserve: same2 has none; err is out; dry–same1 is the only pair: right.
    expect(score(t, P("reserve"))).toMatchObject({ pairs: 1, right: 1 });
    // mcap: dry–same1, dry–same2 decided; same1–same2 equal depth.
    expect(score(t, P("mcap"))).toMatchObject({ pairs: 2, right: 2 });
  });

  it("sorts best first and is empty without onchain facts", () => {
    expect(scores(tokens).map((s) => s.key)[0]).toBe("reserve");
    expect(scores([tok("x", 1_000, { mcap: 1 }), tok("y", 2_000, { mcap: 2 })])).toEqual([]);
  });
});

describe("predictorRun", () => {
  const snap = (tokens: TokenSnapshot[]) => ({ tokens }) as unknown as Snapshot;
  it("keeps the range across soundings with facts and counts where pools beat market cap", () => {
    const old = snap([tok("a", 1_000, { mcap: 1 }), tok("b", 2_000, { mcap: 2 })]);
    const s1 = snap([
      tok("a", 1_000, { mcap: 300, reserve: 10 }),
      tok("b", 5_000, { mcap: 100, reserve: 20 }),
      tok("c", 20_000, { mcap: 200, reserve: 30 }),
    ]);
    const s2 = snap([tok("a", 1_000, { mcap: 1, reserve: 1 }), tok("b", 5_000, { mcap: 2, reserve: 2 })]);
    const run = predictorRun([
      { slot: "2026-12-02", s: old },
      { slot: "2026-12-03T00", s: s1 },
      { slot: "2026-12-03T06", s: s2 },
    ])!;
    expect(run.count).toBe(2);
    expect(run.firstSlot).toBe("2026-12-03T00");
    expect(run.range.mcap.low).toBeCloseTo(1 / 3);
    expect(run.range.mcap.high).toBe(1);
    expect(run.poolBeatsCap).toBe(1);
    expect(run.tokens).toBe(2);
  });
});
