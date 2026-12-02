import { describe, expect, it } from "vitest";
import { classify, sectorOf, type CoinFacts } from "./universe.ts";

const coin = (over: Partial<CoinFacts> = {}): CoinFacts => ({
  id: "x",
  symbol: "X",
  name: "X",
  marketCapUsd: 100_000_000,
  assetPlatformId: "solana",
  solanaMint: "Mint1111111111111111111111111111111111111",
  decimals: 6,
  categories: ["Meme", "Solana Ecosystem"],
  multichain: false,
  ...over,
});

describe("classify", () => {
  it("includes a Solana-primary token with a mint, decimals and market cap", () => {
    expect(classify(coin())).toEqual({ include: true });
  });
  it("keeps SOL out of the index (it is the benchmark)", () => {
    expect(classify(coin({ id: "solana", assetPlatformId: null }))).toMatchObject({ include: false });
  });
  it("drops tokens whose primary platform is another chain", () => {
    const v = classify(coin({ assetPlatformId: "ethereum" }));
    expect(v).toEqual({ include: false, reason: "Primary platform is ethereum, not Solana" });
  });
  it.each([
    ["Stablecoins", /Stablecoin/],
    ["Wrapped-Tokens", /Wrapped/],
    ["Liquid Staked SOL", /Liquid-staked SOL/],
    ["LP Tokens", /vault share/],
    ["Tokenized Stocks", /off-chain/],
  ])("drops category %s", (cat, re) => {
    const v = classify(coin({ categories: [cat] }));
    expect(v.include).toBe(false);
    if (!v.include) expect(v.reason).toMatch(re);
  });
  it("matches categories exactly: a governance token for liquid staking stays in", () => {
    expect(classify(coin({ categories: ["Liquid Staking Governance Tokens"] }))).toEqual({ include: true });
  });
  it("drops the named vault and off-chain tokens CoinGecko doesn't categorise as such", () => {
    expect(classify(coin({ id: "payfi-strategy-token-usdc" })).include).toBe(false);
    expect(classify(coin({ id: "hastra-auto" })).include).toBe(false);
  });
  it("drops tokens missing what a quote needs", () => {
    expect(classify(coin({ solanaMint: null })).include).toBe(false);
    expect(classify(coin({ decimals: null })).include).toBe(false);
    expect(classify(coin({ marketCapUsd: 0 })).include).toBe(false);
  });
});

describe("sectorOf", () => {
  it("picks the first matching sector", () => {
    expect(sectorOf(["Meme", "Decentralized Finance (DeFi)"])).toBe("Meme");
    expect(sectorOf(["Decentralized Exchange (DEX)"])).toBe("DeFi");
    expect(sectorOf(["Oracle"])).toBe("Infrastructure");
    expect(sectorOf([])).toBe("Other");
  });
});
