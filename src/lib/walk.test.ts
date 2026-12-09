import { describe, expect, it } from "vitest";
import type { Snapshot, Sounding, TokenSnapshot } from "./types.ts";
import { nextSlotAfter, soundingLog } from "./walk.ts";

const q = (usd: number, kept: number, at: string): Sounding => ({ usd, amountRaw: "1", outUsdc: usd * kept, kept, route: [], at });

const tok = (symbol: string, marketCapUsd: number, soundings: Sounding[], d5: number | null): TokenSnapshot => ({
  id: symbol.toLowerCase(),
  symbol,
  name: symbol,
  mint: `${symbol}-mint`,
  decimals: 6,
  image: null,
  marketCapUsd,
  priceUsd: 1,
  marketCapRank: null,
  priceUpdatedAt: null,
  sector: "Meme",
  multichain: false,
  soundings,
  depth: { d2: null, d5, d10: null },
  capped: false,
  problem: null,
});

const bonk = tok(
  "BONK",
  2e8,
  [q(2000, 0.97, "2026-12-09T06:30:41.000Z"), q(1000, 0.99, "2026-12-09T06:30:40.000Z"), q(5000, 0.8, "2026-12-09T06:30:42.000Z")],
  2000,
);
const dry = tok("DRY", 1e7, [q(1000, 0.85, "2026-12-09T06:31:50.000Z")], null);
const sol = tok("SOL", 9e10, [q(1000, 1, "2026-12-09T06:30:35.000Z")], 1000);
const lost = { ...tok("LOST", 5e6, [], null), problem: { kind: "no-route" as const, message: "No Jupiter route to USDC" } };

const snap: Snapshot = {
  version: 2,
  date: "2026-12-09",
  slot: "2026-12-09T06",
  startedAt: "2026-12-09T06:30:20.000Z",
  finishedAt: "2026-12-09T06:32:00.000Z",
  method: { universe: "", size: 50, ladderUsd: [], stopBelowKept: 0.9, quote: { endpoint: "", outputMint: "", slippageBps: 100, swapMode: "ExactIn" }, prices: { endpoint: "" } },
  benchmark: sol,
  tokens: [bonk, dry, lost],
  excluded: [
    { id: "a", symbol: "A", name: "A", marketCapUsd: 1, reason: "Primary platform is ethereum, not Solana" },
    { id: "b", symbol: "B", name: "B", marketCapUsd: 1, reason: "Primary platform is aptos, not Solana" },
    { id: "c", symbol: "C", name: "C", marketCapUsd: 1, reason: "Stablecoin: designed to hold $1, redeemable off-market" },
    { id: "d", symbol: "D", name: "D", marketCapUsd: 1, reason: "Liquid-staked SOL: redeemable for SOL, so it tracks SOL's depth" },
    { id: "e", symbol: "E", name: "E", marketCapUsd: 1, reason: "Liquid-staked SOL: redeemable for SOL, so it tracks SOL's depth" },
    { id: "solana", symbol: "SOL", name: "Solana", marketCapUsd: 1, reason: "SOL itself: shown as the benchmark, outside the index" },
  ],
  calls: { coingecko: 12, jupiter: 6 },
};

describe("soundingLog", () => {
  const log = soundingLog(snap);

  it("reads the run's own times and counts", () => {
    expect(log.seconds).toBe(100);
    expect(log.firstQuoteAt).toBe("2026-12-09T06:30:35.000Z");
    expect(log.lastQuoteAt).toBe("2026-12-09T06:31:50.000Z");
    expect(log.quoteSeconds).toBe(75);
    expect(log.quotes).toBe(5);
    expect(log.tokensQuoted).toBe(3);
    expect(log.noRoute).toBe(1);
    expect(log.failed).toBe(0);
    expect(log.coingeckoCalls).toBe(12);
    expect(log.index).toBe(3);
  });

  it("groups the coins set aside, leaving SOL itself out", () => {
    expect(log.setAside).toBe(5);
    expect(log.otherChain).toBe(2);
    expect(log.chains).toEqual(["aptos", "ethereum"]);
    expect(log.kinds).toEqual([
      { kind: "Liquid-staked SOL", n: 2 },
      { kind: "Stablecoin", n: 1 },
    ]);
  });

  it("walks one token's ladder smallest sale first, and totals the index", () => {
    expect(log.example?.t.symbol).toBe("BONK");
    expect(log.example?.rungs.map((r) => r.usd)).toEqual([1000, 2000, 5000]);
    expect(log.example?.pass.usd).toBe(2000);
    expect(log.example?.fail.usd).toBe(5000);
    expect(log.totals.depth5Usd).toBe(2000);
    expect(log.totals.dry5).toBe(2);
  });
});

describe("nextSlotAfter", () => {
  it("is six hours on, at half past", () => {
    expect(nextSlotAfter("2026-12-09T06")).toBe("2026-12-09T12:30:00.000Z");
    expect(nextSlotAfter("2026-12-09T18")).toBe("2026-12-10T00:30:00.000Z");
  });
});
