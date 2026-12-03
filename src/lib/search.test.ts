import { describe, expect, it } from "vitest";
import { matchTokens } from "./search.ts";

const rows = [
  { id: "pump-fun", symbol: "PUMP", name: "Pump.fun" },
  { id: "jupiter-exchange-solana", symbol: "JUP", name: "Jupiter" },
  { id: "bonk", symbol: "BONK", name: "Bonk" },
  { id: "book-of-meme", symbol: "BOME", name: "BOOK OF MEME" },
  { id: "jupiter-perpetuals", symbol: "JLP", name: "Jupiter Perps LP" },
];

describe("matchTokens", () => {
  it("puts an exact symbol first, then symbol prefixes, then name prefixes", () => {
    expect(matchTokens(rows, "jup").map((r) => r.symbol)).toEqual(["JUP", "JLP"]);
    expect(matchTokens(rows, "bo").map((r) => r.symbol)).toEqual(["BONK", "BOME"]);
  });
  it("ignores case, spaces and punctuation", () => {
    expect(matchTokens(rows, "Pump.Fun")[0].id).toBe("pump-fun");
    expect(matchTokens(rows, "book of")[0].symbol).toBe("BOME");
  });
  it("returns the list in its own order for an empty query, up to the limit", () => {
    expect(matchTokens(rows, "  ", 2).map((r) => r.symbol)).toEqual(["PUMP", "JUP"]);
  });
  it("returns nothing when nothing matches", () => {
    expect(matchTokens(rows, "zzz")).toEqual([]);
  });
});
