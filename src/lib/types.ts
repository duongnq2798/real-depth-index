/** One quoted sale: sell `usd` worth of the token (at the CoinGecko price) into USDC through Jupiter. */
export interface Sounding {
  usd: number;
  amountRaw: string;
  outUsdc: number;
  /** outUsdc ÷ usd: the share of CoinGecko value the sale actually kept. */
  kept: number;
  route: string[];
  at: string;
  /** Jupiter found no route for this size: nothing could be sold, so it kept 0. */
  noRoute?: true;
}

export interface Depth {
  /** Largest quoted sale keeping ≥98% (≤2% loss). null: even the smallest sale lost more. */
  d2: number | null;
  d5: number | null;
  d10: number | null;
}

export interface TokenSnapshot {
  id: string;
  symbol: string;
  name: string;
  mint: string;
  decimals: number;
  image: string | null;
  marketCapUsd: number;
  priceUsd: number;
  /** CoinGecko's overall market-cap rank (all chains). */
  marketCapRank: number | null;
  priceUpdatedAt: string | null;
  sector: string;
  /** The token also has contracts on other chains; this measures Solana depth only. */
  multichain: boolean;
  soundings: Sounding[];
  depth: Depth;
  /** Every ladder size passed, so the real depth is larger than the ladder can show. */
  capped: boolean;
  /** No Jupiter route even for the smallest sale, or quoting failed. */
  problem: null | { kind: "no-route" | "error"; message: string };
}

export interface Exclusion {
  id: string;
  symbol: string;
  name: string;
  marketCapUsd: number;
  reason: string;
}

export interface Snapshot {
  version: 1;
  /** UTC date the snapshot belongs to, YYYY-MM-DD. */
  date: string;
  startedAt: string;
  finishedAt: string;
  method: {
    universe: string;
    size: number;
    ladderUsd: number[];
    stopBelowKept: number;
    quote: { endpoint: string; outputMint: string; slippageBps: number; swapMode: "ExactIn" };
    prices: { endpoint: string };
  };
  benchmark: TokenSnapshot | null;
  tokens: TokenSnapshot[];
  excluded: Exclusion[];
  calls: { coingecko: number; jupiter: number };
}

/** One line per snapshot in public/data/index.json. */
export interface SnapshotIndexEntry {
  date: string;
  file: string;
  tokens: number;
  marketCapUsd: number;
  depth5Usd: number;
}
