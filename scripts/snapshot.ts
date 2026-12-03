/**
 * Real Depth snapshot, every six hours.
 *
 *   node --env-file-if-exists=.env.local scripts/snapshot.ts
 *
 * Reads COINGECKO_API_KEY from the environment only and never prints it. Writes:
 *   public/data/snapshots/YYYY-MM-DDTHH.json   the full snapshot (six-hour UTC slot), every quote included
 *   public/data/latest.json                 a copy of the newest snapshot
 *   public/data/latest.csv                  one row per token
 *   public/data/index.json                  one line per snapshot
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { depthOf, depthRatio, isCapped, LADDER_USD, rawForUsd, STOP_BELOW_KEPT, totals } from "../src/lib/depth.ts";
import { getJson, HttpError, limiter } from "../src/lib/http.ts";
import { indexEntry, mergeIndex, slotOf, venuesOf } from "../src/lib/record.ts";
import type { Exclusion, Onchain, Snapshot, SnapshotIndexEntry, Sounding, TokenSnapshot } from "../src/lib/types.ts";
import { CANDIDATES, CATEGORY, classify, INDEX_SIZE, sectorOf, type CoinFacts } from "../src/lib/universe.ts";

const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const WSOL = "So11111111111111111111111111111111111111112";
const SLIPPAGE_BPS = 100;
const JUP_BASE = process.env.JUPITER_API_BASE?.trim() || "https://lite-api.jup.ag/swap/v1";

const key = process.env.COINGECKO_API_KEY?.trim();
if (!key) {
  console.error("COINGECKO_API_KEY is not set. Put it in .env.local (never commit it) or the CI secret.");
  process.exit(1);
}
const demo = process.env.COINGECKO_API_TIER?.trim().toLowerCase() === "demo";
const CG = demo ? "https://api.coingecko.com/api/v3" : "https://pro-api.coingecko.com/api/v3";
const CG_HEADERS = { accept: "application/json", [demo ? "x-cg-demo-api-key" : "x-cg-pro-api-key"]: key };

const calls = { coingecko: 0, jupiter: 0 };

/** Jupiter's keyless API rate-limits bursts: at most one quote every QUOTE_GAP_MS across the whole run. */
const QUOTE_GAP_MS = 250;
let nextQuoteAt = 0;
async function paced<T>(fn: () => Promise<T>): Promise<T> {
  const wait = Math.max(0, nextQuoteAt - Date.now());
  nextQuoteAt = Math.max(Date.now(), nextQuoteAt) + QUOTE_GAP_MS;
  if (wait) await new Promise((r) => setTimeout(r, wait));
  return fn();
}
const cg = <T>(path: string) => {
  calls.coingecko++;
  return getJson<T>(`${CG}${path}`, { headers: CG_HEADERS, retries: 3 });
};

interface MarketRow {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  current_price: number | null;
  market_cap: number | null;
  market_cap_rank: number | null;
  last_updated: string | null;
}

interface CoinDetail {
  asset_platform_id: string | null;
  platforms?: Record<string, string>;
  detail_platforms?: Record<string, { decimal_place: number | null; contract_address: string }>;
  categories?: string[];
}

interface JupQuote {
  outAmount: string;
  routePlan: Array<{ percent?: number | null; swapInfo: { label?: string; inputMint?: string } }>;
}

/** /onchain/networks/solana/tokens/multi/{addresses}?include=top_pools */
interface OnchainMulti {
  data: Array<{
    attributes: { address: string; price_usd?: string | null; total_reserve_in_usd: string | null; volume_usd?: { h24?: string | null } | null };
    relationships?: { top_pools?: { data: Array<{ id: string }> } };
  }>;
  included?: Array<{
    id: string;
    type: string;
    attributes: { name?: string; reserve_in_usd?: string | null };
    relationships?: { dex?: { data?: { id: string } } };
  }>;
}

/** /onchain/networks/solana/tokens/{address}/info */
interface OnchainInfo {
  data: { attributes: { gt_score?: number | null; holders?: { count?: number | null; distribution_percentage?: { top_10?: string | null } | null } | null } };
}

const ONCHAIN = "/onchain/networks/solana/tokens";
const MULTI_BATCH = 30;

const DATA = join(process.cwd(), "public", "data");

async function main() {
  const startedAt = new Date().toISOString();
  const date = startedAt.slice(0, 10);
  const slot = slotOf(startedAt);
  log(`Snapshot ${slot}`);

  // 1. Candidates: the category, by market cap.
  const markets: MarketRow[] = [];
  for (let page = 1; page <= CANDIDATES / 100; page++) {
    markets.push(
      ...(await cg<MarketRow[]>(`/coins/markets?vs_currency=usd&category=${CATEGORY}&order=market_cap_desc&per_page=100&page=${page}`)),
    );
  }
  markets.sort((a, b) => (b.market_cap ?? 0) - (a.market_cap ?? 0));
  log(`${markets.length} candidates from /coins/markets?category=${CATEGORY}`);

  // 2. Details in market-cap order until the index is full. Everything dropped above the cut-off is recorded.
  const detailLimit = limiter(8);
  const included: Array<{ m: MarketRow; f: CoinFacts }> = [];
  const excluded: Exclusion[] = [];
  let sol: MarketRow | null = null;
  for (let i = 0; i < markets.length && included.length < INDEX_SIZE; i += 10) {
    const batch = markets.slice(i, i + 10);
    const facts = await Promise.all(batch.map((m) => detailLimit(() => factsFor(m))));
    for (let k = 0; k < batch.length && included.length < INDEX_SIZE; k++) {
      const m = batch[k];
      const f = facts[k];
      if (m.id === "solana") sol = m;
      const v = classify(f);
      if (v.include) included.push({ m, f });
      else excluded.push({ id: m.id, symbol: m.symbol.toUpperCase(), name: m.name, marketCapUsd: m.market_cap ?? 0, reason: v.reason });
    }
  }
  log(`${included.length} included, ${excluded.length} excluded above the cut-off`);

  // 3. Sound every token: a 1-2-5 ladder of Jupiter quotes into USDC. Two tokens at a time, one quote at a time each.
  const tokens: TokenSnapshot[] = [];
  for (const { m, f } of included) {
    let t = await sound(m, f.solanaMint!, f.decimals!, sectorOf(f.categories), f.multichain);
    if (t.problem?.kind === "error") {
      // A broken-off ladder would understate depth: wait, then sound the token once more from the start.
      await new Promise((r) => setTimeout(r, 5_000));
      t = await sound(m, f.solanaMint!, f.decimals!, sectorOf(f.categories), f.multichain);
    }
    log(`  ${t.symbol.padEnd(10)} d5 ${t.depth.d5 ?? "none"}${t.problem ? ` (${t.problem.kind})` : ""}`);
    tokens.push(t);
  }
  const benchmark = sol ? await sound(sol, WSOL, 9, "Layer 1", false) : null;

  // 4. CoinGecko onchain facts for each mint: pool reserves, 24h volume, top pool, holders, GT score.
  const everyToken = benchmark ? [...tokens, benchmark] : tokens;
  const facts = await onchainFacts(everyToken.map((t) => t.mint));
  for (const t of everyToken) t.onchain = facts.get(t.mint) ?? null;
  log(`Onchain facts for ${[...facts.values()].filter(Boolean).length} of ${everyToken.length} mints`);

  const snapshot: Snapshot = {
    version: 2,
    date,
    slot,
    startedAt,
    finishedAt: new Date().toISOString(),
    method: {
      universe: `CoinGecko category "${CATEGORY}", top ${CANDIDATES} by market cap; primary platform Solana; stablecoins, wrapped/bridged tokens, liquid-staked SOL, LP/vault shares and tokenized off-chain assets dropped; the ${INDEX_SIZE} largest remaining`,
      size: INDEX_SIZE,
      ladderUsd: [...LADDER_USD],
      stopBelowKept: STOP_BELOW_KEPT,
      quote: { endpoint: `${JUP_BASE.replace(/^https?:\/\//, "")}/quote`, outputMint: USDC, slippageBps: SLIPPAGE_BPS, swapMode: "ExactIn" },
      prices: { endpoint: `/coins/markets?vs_currency=usd&category=${CATEGORY}` },
      onchain: { endpoints: [`${ONCHAIN}/multi/{mints}?include=top_pools`, `${ONCHAIN}/{mint}/info`] },
    },
    benchmark,
    tokens,
    excluded,
    calls,
  };
  write(snapshot);
  const tt = totals(tokens);
  log(`Done: $${Math.round(tt.marketCapUsd / 1e6)}M market cap, $${Math.round(tt.depth5Usd / 1e3)}k Real Depth at 5%, ${calls.coingecko} CoinGecko + ${calls.jupiter} Jupiter calls`);
}

async function factsFor(m: MarketRow): Promise<CoinFacts> {
  const d = await cg<CoinDetail>(
    `/coins/${encodeURIComponent(m.id)}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false&sparkline=false`,
  );
  return {
    id: m.id,
    symbol: m.symbol.toUpperCase(),
    name: m.name,
    marketCapUsd: m.market_cap,
    assetPlatformId: d.asset_platform_id || null,
    solanaMint: d.detail_platforms?.solana?.contract_address || d.platforms?.solana || null,
    decimals: d.detail_platforms?.solana?.decimal_place ?? null,
    categories: d.categories ?? [],
    multichain: Object.entries(d.platforms ?? {}).some(([k, v]) => k && v && k !== "solana"),
  };
}

async function sound(m: MarketRow, mint: string, decimals: number, sector: string, isMultichain: boolean): Promise<TokenSnapshot> {
  const price = m.current_price ?? 0;
  const soundings: Sounding[] = [];
  let problem: TokenSnapshot["problem"] = null;
  if (!(price > 0)) problem = { kind: "error", message: "No CoinGecko price" };
  for (const usd of problem ? [] : LADDER_USD) {
    const amountRaw = rawForUsd(usd, price, decimals);
    const at = new Date().toISOString();
    try {
      calls.jupiter++;
      const q = await paced(() =>
        getJson<JupQuote>(
          `${JUP_BASE}/quote?inputMint=${mint}&outputMint=${USDC}&amount=${amountRaw}&slippageBps=${SLIPPAGE_BPS}&swapMode=ExactIn`,
          { timeoutMs: 15_000, retries: 5 },
        ),
      );
      const outUsdc = Number(q.outAmount) / 1e6;
      const route = [...new Set(q.routePlan.map((r) => r.swapInfo.label ?? "Unknown venue"))];
      const kept = round(outUsdc / usd, 6);
      soundings.push({ usd, amountRaw, outUsdc: round(outUsdc, 2), kept, route, at, venues: venuesOf(q.routePlan, mint) });
      if (kept < STOP_BELOW_KEPT) break;
    } catch (e) {
      const noRoute = e instanceof HttpError && (e.status === 400 || e.status === 404);
      if (noRoute && soundings.length > 0) {
        // A smaller sale had a route and this size has none: nothing of it could be sold.
        soundings.push({ usd, amountRaw, outUsdc: 0, kept: 0, route: [], at, noRoute: true });
      } else {
        problem = {
          kind: noRoute ? "no-route" : "error",
          message: noRoute ? "No Jupiter route to USDC" : (e instanceof Error ? e.message : String(e)).slice(0, 160),
        };
      }
      break;
    }
  }
  return {
    id: m.id,
    symbol: m.symbol.toUpperCase(),
    name: m.name,
    mint,
    decimals,
    image: m.image ?? null,
    marketCapUsd: m.market_cap ?? 0,
    priceUsd: price,
    marketCapRank: m.market_cap_rank ?? null,
    priceUpdatedAt: m.last_updated ?? null,
    sector,
    multichain: isMultichain,
    soundings,
    depth: depthOf(soundings),
    capped: isCapped(soundings),
    problem,
  };
}

/** Onchain facts per mint. A failed call leaves that mint's facts null; it never stops the snapshot. */
async function onchainFacts(mints: string[]): Promise<Map<string, Onchain | null>> {
  const out = new Map<string, Onchain | null>();
  const num = (x: unknown): number | null => (x === null || x === undefined || x === "" || !Number.isFinite(Number(x)) ? null : Number(x));
  const whole = (x: unknown) => {
    const n = num(x);
    return n === null ? null : Math.round(n);
  };
  const pools = new Map<string, NonNullable<Onchain["topPool"]>>();
  const multi = new Map<string, Pick<Onchain, "reserveUsd" | "volume24hUsd" | "priceUsd" | "topPool">>();
  for (let i = 0; i < mints.length; i += MULTI_BATCH) {
    const batch = mints.slice(i, i + MULTI_BATCH);
    try {
      const r = await cg<OnchainMulti>(`${ONCHAIN}/multi/${batch.join(",")}?include=top_pools`);
      for (const p of r.included ?? []) {
        if (p.type !== "pool") continue;
        pools.set(p.id, { name: p.attributes.name ?? p.id, dex: p.relationships?.dex?.data?.id ?? "unknown", reserveUsd: whole(p.attributes.reserve_in_usd) });
      }
      for (const d of r.data) {
        const top = d.relationships?.top_pools?.data?.[0];
        multi.set(d.attributes.address, {
          reserveUsd: whole(d.attributes.total_reserve_in_usd),
          volume24hUsd: whole(d.attributes.volume_usd?.h24),
          priceUsd: num(d.attributes.price_usd),
          topPool: top ? (pools.get(top.id) ?? null) : null,
        });
      }
    } catch (e) {
      log(`  onchain multi failed for a batch: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  const infoLimit = limiter(8);
  await Promise.all(
    mints.map((mint) =>
      infoLimit(async () => {
        let info: OnchainInfo["data"]["attributes"] | null = null;
        try {
          info = (await cg<OnchainInfo>(`${ONCHAIN}/${mint}/info`)).data.attributes;
        } catch (e) {
          log(`  onchain info failed for ${mint}: ${e instanceof Error ? e.message : String(e)}`);
        }
        const m = multi.get(mint);
        if (!m && !info) {
          out.set(mint, null);
          return;
        }
        const top10 = num(info?.holders?.distribution_percentage?.top_10);
        const gt = num(info?.gt_score);
        out.set(mint, {
          reserveUsd: m?.reserveUsd ?? null,
          volume24hUsd: m?.volume24hUsd ?? null,
          priceUsd: m?.priceUsd ?? null,
          topPool: m?.topPool ?? null,
          holders: whole(info?.holders?.count),
          top10Pct: top10 === null ? null : round(top10, 2),
          gtScore: gt === null ? null : round(gt, 1),
        });
      }),
    ),
  );
  return out;
}

function write(s: Snapshot) {
  mkdirSync(join(DATA, "snapshots"), { recursive: true });
  const json = JSON.stringify(s, null, 1) + "\n";
  const file = `snapshots/${s.slot}.json`;
  writeFileSync(join(DATA, file), json);
  writeFileSync(join(DATA, "latest.json"), json);
  writeFileSync(join(DATA, "latest.csv"), csv(s));

  const indexPath = join(DATA, "index.json");
  const prev: SnapshotIndexEntry[] = existsSync(indexPath) ? JSON.parse(readFileSync(indexPath, "utf8")) : [];
  writeFileSync(indexPath, JSON.stringify(mergeIndex(prev, indexEntry(s, file)), null, 1) + "\n");
}

function csv(s: Snapshot): string {
  const head = [
    "date", "id", "symbol", "name", "mint", "sector", "multichain", "market_cap_usd", "price_usd",
    "real_depth_2pct_usd", "real_depth_5pct_usd", "real_depth_10pct_usd", "depth_ratio_5pct", "capped", "problem",
    "pool_reserve_usd", "volume_24h_usd", "holders", "top10_holders_pct", "gt_score", "slot",
  ];
  const cell = (v: unknown) => {
    const x = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x;
  };
  const rows = s.tokens.map((t) =>
    [
      s.date, t.id, t.symbol, t.name, t.mint, t.sector, t.multichain, t.marketCapUsd, t.priceUsd,
      t.depth.d2, t.depth.d5, t.depth.d10, depthRatio(t)?.toPrecision(4), t.capped, t.problem?.kind,
      t.onchain?.reserveUsd, t.onchain?.volume24hUsd, t.onchain?.holders, t.onchain?.top10Pct, t.onchain?.gtScore, s.slot,
    ].map(cell).join(","),
  );
  return [head.join(","), ...rows].join("\n") + "\n";
}

const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;
const log = (s: string) => console.log(s);

main().catch((e) => {
  // Never print request headers; HttpError URLs carry no key (the key is a header).
  console.error(e instanceof Error ? e.message : String(e));
  process.exit(1);
});
