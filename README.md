# Real Depth Index

**Market cap is what a token is worth on paper. Real Depth is what it's worth to a seller.**

An index of Solana's 50 largest native tokens, sounded every six hours, ranked by the largest single sale a live Jupiter quote says the market can take while the seller loses at most 2%, 5% or 10% of the CoinGecko value. Next to it, CoinGecko's onchain data on each token's pools, so reported liquidity can be set against usable liquidity.

First snapshot, 2 Dec 2026 (`public/data/snapshots/2026-12-02.json`): the 50 tokens add up to **$6.5B** of market cap. Selling each one once, losing at most 5%, raises **$4.2M**: 0.065%, about $1 in every $1,500. Seven of the 50 couldn't take even a $1,000 sale at that loss. (The site always shows the newest snapshot; these are the first one's numbers.)

Built for Long Tail (CoinGecko API × Superteam), Analytics, Data & Media track. All code written during the hackathon, from 2 Dec 2026 (see [Built during Long Tail](#built-during-long-tail)).

- **Live:** https://real-depth-index.vercel.app
- **Demo video (2 min 44 s, with voice-over):** https://youtu.be/rbb6FOniWZk (a real recording of the live site, numbers from the 4 Dec 2026 06:32 UTC snapshot; voice: ElevenLabs "Eric", music: Eleven Music)

| | |
|---|---|
| ![The headline, computed from the snapshot](docs/screenshots/1-headline.png) | ![The depth chart: market cap vs Real Depth, with depth contours](docs/screenshots/2-chart.png) |
| ![The index, ranked by Real Depth at 5%](docs/screenshots/3-index.png) | ![A token's soundings: every Jupiter quote as evidence](docs/screenshots/4-token-soundings.png) |

## What's on the site

| Page | What it shows |
|---|---|
| `/` | Written for readers who know nothing about crypto: every loss is said as what you keep ("95¢ of every dollar"), and jargon (market cap, Real Depth, Jupiter, quote, pool, USDC) opens a plain-words note on hover or tap. The headline, computed from the snapshot, next to **the soundings**: one line per token, biggest on paper first, each dropped from what it is worth on paper (a bar above the surface) to the biggest single sale that keeps 95¢ (both sides on log scales with the same height per decade), dropping once left to right on load; a token that couldn't keep 95¢ even on $1,000 drops a short line to a hollow red ring. Point at a line (or focus it and use the arrow keys) to read its token; the switch under it moves every line to its 98¢/95¢/90¢ depth. Then **Sound it yourself**: choose how much of every dollar you keep and one sale size from the quoted ladder; the soundings move with it and draw your sale as a line, 50 dots show which tokens take your sale, and the link carries your choice (`?loss=2&sell=20000`); **how a token is measured**, in three of BONK's stored quotes (paper value, the last sale that kept 95¢, the next one that didn't), each drawn as one dollar and what came back of it; **your turn**: pick any token and any sale on the ladder and read back its stored Jupiter quote (what comes back, cents per dollar, above or below the 95¢ line), every quoted rung shown as a chip, and an amount the sounding never reached said so with the last quote it took; **four surprises**, each with a waterline picture of all 50 tokens (above the line what each is worth on paper, below the biggest sale that keeps 95¢); the change since the last sounding and the index's history line; **every stored sounding as one run** (market cap and one 5% sale of each token, both indexed to 100 at the first sounding and drawn on real time; how much each moved from one sounding to the next, as a median and as the count of 10%+ swings; the heading says "paper is smooth, depth flickers" only while depth's median step is more than 1.5× market cap's; the tokens whose depth changed most often, the ones that never changed, and the ones that couldn't take $1,000 at 5% in any sounding); **the depth chart** (market cap against Real Depth on log axes, with iso-ratio lines drawn as depth contours, as on a nautical chart, its corners named and the surprising tokens annotated); **the cliff** (every token's quotes as one line: value kept against sale size; the tokens the page talks about in colour, the rest grey until pointed at); **reported vs usable liquidity** (CoinGecko pool reserves against one Jupiter-quoted sale); **which number tells you the depth** (for every pair of tokens whose depth differs, how often each CoinGecko number picks the deeper one: pool reserves, 24h volume, GeckoTerminal score, holders, market cap, top-10 share, against a coin toss; the newest snapshot and the range across all stored ones, `src/lib/predictors.ts`); movers since the last snapshot; **depth by sector** and **by Solana venue**; the index as an interactive table (sort by any column, filter by sector, search) |
| Every page | **Find a token** in the header (or `/`, Ctrl/⌘+K): search the snapshot's 50 tokens and SOL by symbol or name, each shown with its value on paper, its Real Depth and both ranks; Enter opens its quotes. Runs in the page, no request |
| `/token/[id]` | One token's soundings: every quote on the ladder, what it paid, the venues on the route, the time; depth at 2/5/10%; where the Real Depth sale is routed, by venue; its pools, volume, holders and GeckoTerminal score from CoinGecko onchain; history over every snapshot, with how often its depth changed, its low and high, and its market cap over the same span; an embeddable card with a copy-the-code button |
| `/notes`, `/notes/[date]` | One note a day, written by code from the difference between two snapshots (every number from the files, every token linked), each with its own share image |
| `/embed/[id]` | The token card for other sites, as an iframe |
| `/how-it-works` | The newest sounding told start to finish in plain words, with its own clock: which tokens and why the rest were set aside, the CoinGecko calls, one token's full ladder of Jupiter quotes against the 95¢ line, how the headline is added up, the file it wrote, and links to check each step |
| `/method` | The method, what else is recorded, every exclusion with its reason, and where the measurement stops |
| `/data` | `latest.json`, `latest.csv`, `index.json` and every snapshot, free to download |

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
| Pool reserves (the "reported liquidity" set against one quoted sale), 24h volume, largest pool and pool price | `/onchain/networks/solana/tokens/multi/{mints}?include=top_pools` |
| Holders, top-10 holder share, GeckoTerminal score | `/onchain/networks/solana/tokens/{mint}/info` |

About 250 CoinGecko calls and 360 Jupiter quotes per snapshot, about two minutes end to end, four times a day. Every page says "Data by CoinGecko API"; Real Depth, the share of market cap, bands and findings are our calculations and are labelled as ours.

## How Solana is used

- **Onchain liquidity is the measurement.** Every Real Depth is a Jupiter quote routed through Solana DEX pools for a token's SPL mint into USDC. The route is stored with the quote and shown on the token page.
- **Depth by venue.** Each quote also records which Solana venues sold the token on the first hop, and in what shares (Jupiter's route plan). The index page adds them up: how much of the index's one-sale depth runs through Orca Whirlpool, Raydium, Meteora DLMM, Pump.fun AMM and the rest.
- **Solana-native universe.** Only tokens whose primary platform is Solana are ranked; the SPL mint and decimals come from CoinGecko and are shown in full on each token page, linked to Solscan.
- SOL itself is the benchmark: the depth of the chain's own asset, for scale.

## Run it

```bash
pnpm install
cp .env.example .env.local      # add COINGECKO_API_KEY (never commit it)
pnpm snapshot                   # writes public/data/snapshots/YYYY-MM-DDTHH.json, latest.json, latest.csv, index.json
pnpm dev                        # http://localhost:3000
pnpm test                       # unit tests: depth math, universe rules, slots and venues, sectors/venues/liquidity/movers, notes, chart geometry, findings, palette contrast
pnpm build
```

The API key is read only by the snapshot script, from the environment. The site itself makes no API calls and ships no key.

## Snapshots every six hours

`.github/workflows/snapshot.yml` sounds the index at 00:30, 06:30, 12:30 and 18:30 UTC (and on demand): tests, snapshot, commit of `public/data`. GitHub's own cron never fired for this repository (2–3 Dec: no scheduled run; the snapshots of those days were started by hand), so since 3 Dec `.github/workflows/ticker.yml` keeps the schedule: a job that waits for each slot, dispatches the snapshot, and after about 5h20m hands over to a fresh copy of itself (a cron every three hours restarts the chain if it ever breaks). The site shows when the newest sounding was taken and flags it if a scheduled one is late; `gh run list --workflow snapshot.yml` shows every run. Each snapshot is filed under its six-hour UTC slot; a re-run of the same slot replaces it. The first snapshot (2 Dec) was daily and has no venue or onchain data. It needs one repository secret, `COINGECKO_API_KEY`. The git history of `public/data` is the audit trail; a host connected to the repository rebuilds the site on each snapshot commit.

## Design

A nautical chart: warm chart paper, navy ink, depth contours, shallower water tinted bluer, a drying strip for tokens that can't take even $1k. Newsreader for headlines, IBM Plex Sans for the interface, IBM Plex Mono for every quote and number from outside. Band colours always come with a shape (filled, half, ring, cross) and are contrast-tested from the token file (`src/lib/palette.test.ts`). Motion plays a measurement once and never loops: the hero sounding drops a lead from market cap to Real Depth, chart marks settle onto their soundings and cliff lines are drawn quote by quote as they scroll in. The server renders the final state, and with reduced motion nothing moves. No trackers, no cookies, no third-party requests from the page.

## Built during Long Tail

The whole project is new: there was no earlier version. The repository's first commit, `0c571b6`, is dated 2 Dec 2026, 17:07 UTC, after 1 Dec, the date from which the rules count new work. The git history shows every step, and `git log --reverse` replays it. Main steps (UTC):

| When | Commit | What was built |
|---|---|---|
| 2 Dec 17:07 | `0c571b6` | Universe rules, the Jupiter sounding ladder, Real Depth at 2/5/10%, the index and token pages, method, data downloads, the first snapshot |
| 3 Dec 00:10 | `d3218ca` | Snapshots every six hours by GitHub Action; venues from Jupiter's route plan; CoinGecko onchain pool reserves, volume, holders, GeckoTerminal score |
| 3 Dec 00:42 | `0abf41d` | The cliff chart, reported vs usable liquidity, depth by sector and by venue, the interactive table, notes written from the data, embeds |
| 3 Dec 02:15 | `640d1fd` | The hero sounding gauge and scroll reveals |
| 3 Dec 02:34 | `16bbb1d` | Sound it yourself: the reader picks a loss and a sale size; gauge, dots, table and link follow |
| 3 Dec 02:49 | `715091e` | Hero layout: gauge beside the headline, Sound it yourself as a band |
| 9 Dec 08:40 | `7248b84` | Every stored sounding as one run: market cap against depth over time, step sizes, the tokens whose depth flickers, holds, or stays dry |

Snapshot commits (`Snapshot YYYY-MM-DDTHH`) are made by the GitHub Action and contain data only.

## Credits

Data by [CoinGecko API](https://www.coingecko.com/en/api). Sell quotes by [Jupiter](https://jup.ag). Not financial advice.
