import { describe, expect, it } from "vitest";
import { DEFAULT_EXPLORE, exploreQuery, parseExplore, takes } from "./explore.ts";

describe("explore state", () => {
  it("reads loss and sale size from the query string", () => {
    expect(parseExplore("?loss=2&sell=100000")).toEqual({ loss: "d2", sell: 1e5 });
    expect(parseExplore("?loss=10&sell=50000000")).toEqual({ loss: "d10", sell: 5e7 });
  });

  it("only accepts sizes and losses that were actually quoted", () => {
    expect(parseExplore("?loss=3&sell=12345")).toEqual(DEFAULT_EXPLORE);
    expect(parseExplore("?loss=5&sell=abc")).toEqual(DEFAULT_EXPLORE);
    expect(parseExplore("")).toEqual(DEFAULT_EXPLORE);
  });

  it("round-trips through the URL and keeps the default address plain", () => {
    expect(exploreQuery(DEFAULT_EXPLORE)).toBe("");
    const e = { loss: "d10" as const, sell: 2e6 };
    expect(parseExplore(exploreQuery(e))).toEqual(e);
  });

  it("a token takes a sale only if its quoted depth at that loss reaches it", () => {
    const depth = { d2: 5e3, d5: 2e4, d10: 5e4 };
    expect(takes(depth, { loss: "d2", sell: 5e3 })).toBe(true);
    expect(takes(depth, { loss: "d2", sell: 1e4 })).toBe(false);
    expect(takes(depth, { loss: "d5", sell: 1e4 })).toBe(true);
    expect(takes(depth, { loss: "d10", sell: 1e5 })).toBe(false);
    // Couldn't take even the first $1k rung at that loss.
    expect(takes({ d2: null, d5: null, d10: null }, { loss: "d10", sell: 1e3 })).toBe(false);
  });
});
