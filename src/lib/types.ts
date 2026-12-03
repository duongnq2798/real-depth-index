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
  /**
   * Where the token itself was sold: the first hop of Jupiter's route, by venue, as a share of the input
   * (Jupiter's routePlan `percent` for steps whose input is this token). From version 2 snapshots on.
   */
  venues?: VenueShare[];
}

export interface VenueShare {
  label: string;
  /** 0–1 of the tokens sold that went through this venue on the first hop. */
  share: number;
}

/** CoinGecko onchain (GeckoTerminal) facts for the token's Solana mint, fetched with the snapshot. */
export interface Onchain {
  /** `total_reserve_in_usd` from /onchain/networks/solana/tokens/multi: the USD value held in the token's pools, both sides. */
  reserveUsd: number | null;
  /** `volume_usd.h24` from the same call. */
  volume24hUsd: number | null;
  /** `price_usd` from the same call: the pool price, to check the CoinGecko price every quote is measured against. */
  priceUsd?: number | null;
  /** The token's top pool from `include=top_pools`. */
  topPool: { name: string; dex: string; reserveUsd: number | null } | null;
  /** `holders.count` from /onchain/networks/solana/tokens/{mint}/info. */
  holders: number | null;
  /** `holders.distribution_percentage.top_10`: share of supply held by the 10 largest wallets, 0–100. */
  top10Pct: number | null;
  /** `gt_score`, GeckoTerminal's 0–100 token score. */
  gtScore: number | null;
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
  /** CoinGecko onchain facts; absent in version 1 snapshots, null if the calls failed. */
  onchain?: Onchain | null;
}

export interface Exclusion {
  id: string;
  symbol: string;
  name: string;
  marketCapUsd: number;
  reason: string;
}

export interface Snapshot {
  /** 1: daily, depth only. 2: every six hours, with venues and CoinGecko onchain facts. */
  version: 1 | 2;
  /** UTC date the snapshot belongs to, YYYY-MM-DD. */
  date: string;
  /** Six-hour UTC slot, YYYY-MM-DDTHH (HH = 00, 06, 12 or 18). Absent in version 1 (use slotOf(startedAt)). */
  slot?: string;
  startedAt: string;
  finishedAt: string;
  method: {
    universe: string;
    size: number;
    ladderUsd: number[];
    stopBelowKept: number;
    quote: { endpoint: string; outputMint: string; slippageBps: number; swapMode: "ExactIn" };
    prices: { endpoint: string };
    onchain?: { endpoints: string[] };
  };
  benchmark: TokenSnapshot | null;
  tokens: TokenSnapshot[];
  excluded: Exclusion[];
  calls: { coingecko: number; jupiter: number };
}

/** One line per snapshot in public/data/index.json. */
export interface SnapshotIndexEntry {
  date: string;
  /** Six-hour UTC slot, YYYY-MM-DDTHH. The entry's identity: a re-run of the same slot replaces it. */
  slot: string;
  /** When the sounding started (ISO). */
  at: string;
  file: string;
  tokens: number;
  marketCapUsd: number;
  depth2Usd: number;
  depth5Usd: number;
  depth10Usd: number;
  /** Tokens that couldn't take even $1k at 5%. */
  dry5: number;
  /** Sum of CoinGecko onchain pool reserves over the index tokens that have one; null before version 2. */
  reserveUsd: number | null;
}
