# Real Depth Index

**Market cap is what a token is worth on paper. Real Depth is what it's worth to a seller.**

A daily index of Solana's 50 largest native tokens, ranked by the largest single sale a live Jupiter quote says the market can take while the seller loses at most 2%, 5% or 10% of the CoinGecko value.

Snapshot of 2 Dec 2026 (`public/data/snapshots/2026-12-02.json`): the 50 tokens add up to **$6.5B** of market cap. Selling each one once, losing at most 5%, raises **$4.2M**: 0.065%, about $1 in every $1,500. Seven of the 50 couldn't take even a $1,000 sale at that loss.

Built for Long Tail (CoinGecko API × Superteam), Analytics, Data & Media track. All code written from 2 Dec 2026.

- **Live:** https://real-depth-index.vercel.app
- **Demo video (2 min 23 s, with voice-over):** https://real-depth-index.vercel.app/demo.mp4 (a real recording of the live site; voice: ElevenLabs "Eric", music: Eleven Music)

| | |
|---|---|
| ![The headline, computed from the snapshot](docs/screenshots/1-headline.png) | ![The depth chart: market cap vs Real Depth, with depth contours](docs/screenshots/2-chart.png) |
| ![The index, ranked by Real Depth at 5%](docs/screenshots/3-index.png) | ![A token's soundings: every Jupiter quote as evidence](docs/screenshots/4-token-soundings.png) |

## What's on the site

| Page | What it shows |
|---|---|
| `/` | The headline, computed from the snapshot; **the depth chart** (market cap against Real Depth on log axes, with iso-ratio lines drawn as depth contours, as on a nautical chart); three findings written from the data; the ranked index |
| `/token/[id]` | One token's soundings: every quote on the ladder, what it paid, the venues on the route, the time; depth at 2/5/10%; history once there are two snapshots |
| `/method` | The method, every exclusion with its reason, and where the measurement stops |
| `/data` | `latest.json`, `latest.csv`, `index.json` and every dated snapshot, free to download |

Every page is static, built from the files in `public/data`. Share images for the index and every token are built from the same files.

## Method

1. **Universe.** CoinGecko `/coins/markets?category=solana-ecosystem`, top 300 by market cap. Keep coins whose primary platform (`/coins/{id}` → `asset_platform_id`) is Solana. Leave out stablecoins, wrapped and bridged assets, liquid-staked SOL, LP and vault shares, and tokenized off-chain assets (matched on exact CoinGecko category names, plus two named IDs, listed in `src/lib/universe.ts`). The 50 largest that remain are the index; SOL is shown as the benchmark.
2. **Sounding.** For each token, a Jupiter quote (`lite-api.jup.ag/swap/v1/quote`, ExactIn, into USDC) at each size on a 1-2-5 ladder from $1k to $50M, valued at the CoinGecko price. Stop after the first sale keeping less than 90%.
3. **Real Depth at x%** = the largest quoted sale before the first one that lost more than x%. A lower bound read off a real quote: never interpolated.
4. **Share of market cap** = Real Depth at 5% ÷ market cap.

Limits (also on `/method`): Solana depth only (multichain tokens are flagged); one sale at once, not split over time; prices and quotes are about a minute apart; a quote is not a trade; the ladder has steps.

## How CoinGecko API is used

CoinGecko is the paper side of every comparison: which tokens exist on Solana, what they are worth, and what each quote is measured against.

| Use | Endpoint |
|---|---|
| Universe, price, market cap (the "on paper" value every quote is compared with) | `/coins/markets?vs_currency=usd&category=solana-ecosystem` |
| Primary platform (Solana-native or not), Solana mint, decimals, categories (exclusion rules, sector labels) | `/coins/{id}` |

About 190 CoinGecko calls and 360 Jupiter quotes per snapshot, about a minute end to end. Every page says "Data by CoinGecko API"; Real Depth, the share of market cap, bands and findings are our calculations and are labelled as ours.

## How Solana is used

- **Onchain liquidity is the measurement.** Every Real Depth is a Jupiter quote routed through Solana DEX pools (in the 2 Dec snapshot most often BisonFi, Orca Whirlpool, Scorch, Meteora DLMM and Raydium; named per quote) for a token's SPL mint into USDC. The route is stored with the quote and shown on the token page.
- **Solana-native universe.** Only tokens whose primary platform is Solana are ranked; the SPL mint and decimals come from CoinGecko and are shown in full on each token page, linked to Solscan.
- SOL itself is the benchmark: the depth of the chain's own asset, for scale.

## Run it

```bash
pnpm install
cp .env.example .env.local      # add COINGECKO_API_KEY (never commit it)
pnpm snapshot                   # writes public/data/snapshots/YYYY-MM-DD.json, latest.json, latest.csv, index.json
pnpm dev                        # http://localhost:3000
pnpm test                       # unit tests: depth math, universe rules, chart geometry, findings, palette contrast
pnpm build
```

The API key is read only by the snapshot script, from the environment. The site itself makes no API calls and ships no key.

## Daily snapshots

`.github/workflows/snapshot.yml` runs at 00:30 UTC (and on demand): tests, snapshot, commit of `public/data`. It needs one repository secret, `COINGECKO_API_KEY`. The git history of `public/data` is the audit trail; a host connected to the repository rebuilds the site on each snapshot commit.

## Design

A nautical chart: warm chart paper, navy ink, depth contours, shallower water tinted bluer, a drying strip for tokens that can't take even $1k. Newsreader for headlines, IBM Plex Sans for the interface, IBM Plex Mono for every quote and number from outside. Band colours always come with a shape (filled, half, ring, cross) and are contrast-tested from the token file (`src/lib/palette.test.ts`). No trackers, no cookies, no third-party requests from the page.

## Credits

Data by [CoinGecko API](https://www.coingecko.com/en/api). Sell quotes by [Jupiter](https://jup.ag). Not financial advice.
