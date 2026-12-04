import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { totals } from "./depth.ts";
import { day, usd } from "./format.ts";
import { homeCard, homeCardAlt, MIN_REAL_PX, realSquare } from "./share-card.ts";
import type { Snapshot, TokenSnapshot } from "./types.ts";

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

const snap = (tokens: TokenSnapshot[], finishedAt = "2026-12-04T06:32:00.044Z") =>
  ({ version: 2, date: "2026-12-04", startedAt: "2026-12-04T06:30:19.339Z", finishedAt, benchmark: null, tokens }) as unknown as Snapshot;

describe("homeCard", () => {
  it("sums market cap and Real Depth at 5% the same way as the home headline", () => {
    const c = homeCard(snap([tok("a", 4e9, 3e6), tok("b", 2e9, 1e6), tok("c", 1e8, null)]));
    expect(c).toMatchObject({ kind: "live", paper: "$6.1B", real: "$4M", tokens: 3, sounded: day("2026-12-04") });
    if (c.kind === "live") {
      expect(c.realSide).toBeCloseTo(Math.sqrt(4e6 / 6.1e9), 12);
      // day() joins with non-breaking spaces so the date never wraps.
      expect(c.sounded.replace(/\s/g, " ")).toBe("4 Dec 2026");
    }
  });

  it("falls back, with no numbers, when there is no snapshot or nothing to show", () => {
    expect(homeCard(null)).toEqual({ kind: "fallback" });
    expect(homeCard(snap([]))).toEqual({ kind: "fallback" });
    expect(homeCard(snap([tok("a", 1e9, null)]))).toEqual({ kind: "fallback" });
    expect(homeCard(snap([tok("a", 0, 1e6)]))).toEqual({ kind: "fallback" });
    expect(homeCard(snap([tok("a", Number.NaN, 1e6)]))).toEqual({ kind: "fallback" });
    expect(homeCard(snap([tok("a", 1e9, 1e6)], ""))).toEqual({ kind: "fallback" });
  });

  it("matches the committed snapshot the site is built from", () => {
    const s = JSON.parse(readFileSync(join(process.cwd(), "public", "data", "latest.json"), "utf8")) as Snapshot;
    const t = totals(s.tokens);
    const c = homeCard(s);
    expect(c.kind).toBe("live");
    if (c.kind === "live") {
      expect(c.paper).toBe(usd(t.marketCapUsd));
      expect(c.real).toBe(usd(t.depth5Usd));
      expect(c.tokens).toBe(s.tokens.length);
    }
  });
});

describe("homeCardAlt", () => {
  it("names the figures and date on the live card, and none on the fallback", () => {
    const live = homeCardAlt(homeCard(snap([tok("a", 4e9, 3e6), tok("b", 2e9, 1e6)])));
    expect(live).toContain("4 Dec 2026");
    expect(live).toContain("$6B on paper");
    expect(live).toContain("$4M real");
    const fallback = homeCardAlt({ kind: "fallback" });
    expect(fallback).not.toMatch(/\d/);
  });
});

describe("realSquare", () => {
  it("keeps areas in proportion", () => {
    const r = realSquare(Math.sqrt(0.000676), 316);
    expect(r.toScale).toBe(true);
    expect((r.px / 316) ** 2).toBeCloseTo(0.000676, 5);
  });

  it("stops claiming scale when the square would vanish", () => {
    expect(realSquare(0.001, 316)).toEqual({ px: MIN_REAL_PX, toScale: false });
  });
});
