/**
 * Which tokens are in the index. Rules are public on /method and in the README; every coin dropped above the
 * cut-off is listed with its reason in the snapshot file.
 */

export const INDEX_SIZE = 50;
export const CATEGORY = "solana-ecosystem";
export const CANDIDATES = 300;

/** Exact CoinGecko category names → why the token's Solana depth doesn't measure market risk. */
const EXCLUDED_CATEGORIES: Array<[string, string]> = [
  ["Stablecoins", "Stablecoin: designed to hold $1, redeemable off-market"],
  ["Yield-Bearing Stablecoin", "Stablecoin: designed to hold $1, redeemable off-market"],
  ["Wrapped-Tokens", "Wrapped or bridged copy of an asset that trades elsewhere"],
  ["Bridged-Tokens", "Wrapped or bridged copy of an asset that trades elsewhere"],
  ["Crypto-Backed Tokens", "Wrapped or bridged copy of an asset that trades elsewhere"],
  ["Liquid Staking Tokens", "Liquid-staked SOL: redeemable for SOL, so it tracks SOL's depth"],
  ["Liquid Staked SOL", "Liquid-staked SOL: redeemable for SOL, so it tracks SOL's depth"],
  ["LP Tokens", "LP or vault share: redeemable for the assets inside"],
  ["Tokenized Assets", "Tokenized off-chain asset: priced and redeemed off-chain"],
  ["Tokenized Stocks", "Tokenized off-chain asset: priced and redeemed off-chain"],
  ["Tokenized Pre-IPO Stocks", "Tokenized off-chain asset: priced and redeemed off-chain"],
  ["Tokenized Treasury Bills (T-Bills)", "Tokenized off-chain asset: priced and redeemed off-chain"],
  ["Tokenized Gold", "Tokenized off-chain asset: priced and redeemed off-chain"],
];

/** Coins CoinGecko lists without a category that would catch them. Each one is named here, in public, with its reason. */
export const EXCLUDED_IDS: Record<string, string> = {
  "payfi-strategy-token-usdc": "LP or vault share: redeemable for the assets inside",
  // CoinGecko files it under "Liquid Staking"; its description: yield from a pool of consumer auto loans.
  "hastra-auto": "Tokenized off-chain asset: priced and redeemed off-chain",
};

export interface CoinFacts {
  id: string;
  symbol: string;
  name: string;
  marketCapUsd: number | null;
  assetPlatformId: string | null;
  solanaMint: string | null;
  decimals: number | null;
  categories: string[];
  /** Also has contracts on other chains. */
  multichain: boolean;
}

export type Verdict = { include: true } | { include: false; reason: string };

export function classify(c: CoinFacts): Verdict {
  if (c.id === "solana") return { include: false, reason: "SOL itself: shown as the benchmark, outside the index" };
  if (c.assetPlatformId !== "solana") {
    return { include: false, reason: `Primary platform is ${c.assetPlatformId ?? "its own chain"}, not Solana` };
  }
  if (EXCLUDED_IDS[c.id]) return { include: false, reason: EXCLUDED_IDS[c.id] };
  for (const [cat, reason] of EXCLUDED_CATEGORIES) {
    if (c.categories.includes(cat)) return { include: false, reason };
  }
  if (!c.solanaMint) return { include: false, reason: "No Solana mint address listed" };
  if (c.decimals === null) return { include: false, reason: "No token decimals listed" };
  if (!(c.marketCapUsd && c.marketCapUsd > 0)) return { include: false, reason: "No market cap reported" };
  return { include: true };
}

/** A short sector label from CoinGecko categories, for the table. First match wins. */
const SECTORS: Array<[RegExp, string]> = [
  [/Meme/, "Meme"],
  [/Decentralized Exchange|Perpetuals|Lending|Yield|Derivatives|Decentralized Finance/, "DeFi"],
  [/DePIN|Internet of Things/, "DePIN"],
  [/Artificial Intelligence|AI Agents/, "AI"],
  [/Oracle|Infrastructure|Interoperability|Cross-chain/, "Infrastructure"],
  [/Gaming|GameFi|Metaverse/, "Gaming"],
  [/NFT/, "NFT"],
  [/Wallets|Exchange-based|Centralized Exchange/, "Exchange & wallet"],
  [/Payment/, "Payments"],
  [/SocialFi|Launchpad/, "Social & launch"],
];

export function sectorOf(categories: string[]): string {
  for (const [re, label] of SECTORS) if (categories.some((c) => re.test(c))) return label;
  return "Other";
}
