import { describe, expect, it } from "vitest";
import { writeNote, plain } from "./notes.ts";
import type { Snapshot, Sounding, TokenSnapshot } from "./types.ts";
import { bySector, byVenue, moveKind, movers, reportedVsUsable } from "./views.ts";

const s = (usd: number, kept: number, venues?: Sounding["venues"]): Sounding => ({ usd, amountRaw: "1", outUsdc: usd * kept, kept, route: [], at: "", venues });

const tok = (id: string, o: Partial<TokenSnapshot> & { d5?: number | null } = {}): TokenSnapshot => ({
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
  depth: { d2: null, d5: o.d5 ?? null, d10: null },
  capped: false,
  problem: null,
  ...o,
});

const snap = (tokens: TokenSnapshot[], slot = "2026-12-03T00"): Snapshot => ({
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

describe("bySector", () => {
  it("sums each sector and puts Other last", () => {
    const rows = bySector([
      tok("a", { sector: "DeFi", marketCapUsd: 3e8, d5: 1e5 }),
      tok("b", { sector: "Other", marketCapUsd: 9e8, d5: 1e4 }),
      tok("c", { sector: "DeFi", marketCapUsd: 1e8, d5: null }),
      tok("d", { sector: "Meme", marketCapUsd: 2e8, d5: 2e4 }),
    ]);
    expect(rows.map((r) => r.sector)).toEqual(["DeFi", "Meme", "Other"]);
    expect(rows[0]).toMatchObject({ tokens: 2, marketCapUsd: 4e8, depth5Usd: 1e5, dry5: 1 });
  });
});

describe("byVenue", () => {
  it("splits each token's depth-sized sale across its first-hop venues", () => {
    const v = byVenue([
      tok("a", { d5: 1e5, soundings: [s(5e4, 0.99, [{ label: "X", share: 1 }]), s(1e5, 0.96, [{ label: "X", share: 0.6 }, { label: "Y", share: 0.4 }])] }),
      tok("b", { d5: 2e4, soundings: [s(2e4, 0.97, [{ label: "Y", share: 1 }])] }),
      tok("c", { d5: 1e4, soundings: [s(1e4, 0.97)] }),
    ]);
    expect(v.rows).toEqual([
      { label: "X", depth5Usd: 60000, tokens: 1, leads: 1 },
      { label: "Y", depth5Usd: 60000, tokens: 2, leads: 1 },
    ]);
    expect(v.attributedUsd).toBe(120000);
    expect(v.unattributedUsd).toBe(10000);
  });
});

describe("reportedVsUsable", () => {
  it("compares pool reserves with one sale and names the big pool a sale can use least of", () => {
    const oc = (reserveUsd: number) => ({ reserveUsd, volume24hUsd: null, topPool: null, holders: null, top10Pct: null, gtScore: null });
    const v = reportedVsUsable([
      tok("deep", { d5: 5e5, onchain: oc(1e7) }),
      tok("thin", { d5: null, onchain: oc(5e6) }),
      tok("none", { d5: 1e4 }),
    ]);
    expect(v.rows.map((r) => r.t.id)).toEqual(["deep", "thin"]);
    expect(v.reserveUsd).toBe(1.5e7);
    expect(v.usable).toBeCloseTo(5e5 / 1.5e7);
    expect(v.thinnest?.t.id).toBe("thin");
  });
});

describe("movers", () => {
  it("classifies moves and lists joiners and leavers", () => {
    expect(moveKind(2e4, 1e4)).toBe("deeper");
    expect(moveKind(1e4, 2e4)).toBe("shallower");
    expect(moveKind(null, 1e4)).toBe("dried");
    expect(moveKind(1e4, null)).toBe("refloated");
    expect(moveKind(1e4, 1e4)).toBe("same");
    const before = snap([tok("a", { d5: 1e4 }), tok("b", { d5: 5e4 }), tok("gone", { d5: 1e3 })], "2026-12-02T18");
    const now = snap([tok("a", { d5: 5e4 }), tok("b", { d5: 5e4 }), tok("new", { d5: 2e3 })]);
    const m = movers(now, before);
    expect(m.changed.map((x) => [x.t.id, x.kind])).toEqual([["a", "deeper"]]);
    expect(m.joined.map((t) => t.id)).toEqual(["new"]);
    expect(m.left.map((t) => t.id)).toEqual(["gone"]);
  });
});

describe("writeNote", () => {
  const before = snap([tok("a", { d5: 1e4 }), tok("b", { d5: 5e4 })], "2026-12-02T18");
  const now = snap([tok("a", { d5: 2e4 }), tok("b", { d5: null })]);
  it("writes the headline and sentences from the numbers", () => {
    const n = writeNote("2026-12-03", "2026-12-03T00", now, { slot: "2026-12-02T18", s: before });
    expect(n.headline).toBe("Real Depth fell 67% to $20k across the index");
    expect(plain(n.paragraphs[0])).toContain("raises $20k, against $60k on 2 Dec 2026");
    expect(n.paragraphs.map(plain)).toContain("Can no longer take a $1,000 sale at 5%: B.");
    expect(plain(n.paragraphs[1])).toBe("Deeper: A ($10k to $20k). ");
  });
  it("links tokens by id", () => {
    const n = writeNote("2026-12-03", "2026-12-03T00", now, { slot: "2026-12-02T18", s: before });
    expect(n.paragraphs[1]).toContainEqual({ id: "a", symbol: "A" });
  });
  it("writes a first note without a comparison", () => {
    const n = writeNote("2026-12-02", "2026-12-02T18", before, null);
    expect(n.against).toBeNull();
    expect(n.headline).toBe("First sounding: $200M on paper, $60k in one sale each");
  });
});
