import Link from "next/link";
import { CliffChart } from "@/components/cliff-chart";
import { DepthChart } from "@/components/depth-chart";
import { SoundItYourself } from "@/components/explorer";
import { IndexTable } from "@/components/index-table";
import { Reveal } from "@/components/reveal";
import { capRows, HowItWorks, Surprise, Waterline, type WaterRow } from "@/components/story";
import { SellOne, type SellToken } from "@/components/sell-one";
import { Soundings } from "@/components/sounding";
import { Term } from "@/components/term";
import { BandBadge, Untrusted } from "@/components/marks";
import { IndexHistory, LiquidityBars, MoverList, SectorTable, VenueBars } from "@/components/views";
import { latest, notes, predictors, previous, snapshotIndex, week } from "@/lib/data";
import { WeekView } from "@/components/week-view";
import { PredictorView } from "@/components/predictor-view";
import { clock, DEMO } from "@/lib/demo";
import { depthRatio, totals } from "@/lib/depth";
import { change, day, oneIn, pct, slotLabel, usd, usdExact, utc } from "@/lib/format";
import { findings, ordinal, walkthrough } from "@/lib/insights";
import { indexRows } from "@/lib/rows";
import { SITE } from "@/lib/site";
import type { TokenSnapshot } from "@/lib/types";
import { bySector, byVenue, movers, reportedVsUsable } from "@/lib/views";

export default function IndexPage() {
  const s = latest();
  const t = totals(s.tokens);
  const f = findings(s.tokens);
  const walk = walkthrough(s.tokens);
  const sol = s.benchmark;
  const prev = previous();
  const wk = week();
  const pr = predictors();
  const m = prev ? movers(s, prev.s) : null;
  const since = prev ? slotLabel(prev.entry.slot) : null;
  const entries = snapshotIndex();
  const liq = reportedVsUsable(s.tokens);
  const thinFirst = liq.thinnest?.t.soundings.find((x) => !x.noRoute) ?? null;
  const smallerDeeper = f.sinker
    ? s.tokens.filter((x) => x.marketCapUsd < f.sinker!.t.marketCapUsd && (x.depth.d5 ?? 0) > (f.sinker!.t.depth.d5 ?? 0)).length
    : 0;
  const venues = byVenue(s.tokens);
  const sectors = bySector(s.tokens);
  const note = notes()[0];
  const byCap = [...s.tokens].sort((a, b) => b.marketCapUsd - a.marketCapUsd);
  const chartNotes: Record<string, string> = Object.fromEntries(
    [
      f.upset && [f.upset.small.id, `takes more than ${f.upset.big.symbol}`],
      f.upset && [f.upset.big.id, `${Math.round(f.upset.sizeMultiple)}× ${f.upset.small.symbol}'s size`],
      f.sinker && [f.sinker.t.id, `${ordinal(f.sinker.capRank)} on paper, ${ordinal(f.sinker.depthRank)} deep`],
      f.climber && [f.climber.t.id, `${ordinal(f.climber.capRank)} on paper, ${ordinal(f.climber.depthRank)} deep`],
    ].filter((x): x is [string, string] => Boolean(x)),
  );
  const highlight = [
    sol?.id,
    byCap[0]?.id,
    byCap[1]?.id,
    f.climber?.t.id,
    f.sinker?.t.id,
    f.upset?.small.id,
    f.upset?.big.id,
    liq.thinnest?.t.id,
  ].filter((x): x is string => Boolean(x));

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <section aria-labelledby="headline" className="pt-6 sm:pt-10">
        {/* Phones: headline, then the soundings, then the reading. Wide screens: the soundings beside both. */}
        <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_27rem] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-y-6">
          <div>
            <p className="ledger text-caption uppercase tracking-[0.12em] text-muted">
              Real Depth Index · sounded {utc(s.finishedAt)} · every six hours
            </p>
            <h1 id="headline" className="mt-4 max-w-4xl font-display text-h1 font-[380] tracking-[-0.015em]">
              Solana&apos;s {t.tokens} largest tokens are worth <span className="whitespace-nowrap">{usd(t.marketCapUsd)}</span> on paper.
              Sell each one once, keeping 95¢ of every dollar, and you walk away with{" "}
              <span className="whitespace-nowrap text-deep">{usd(t.depth5Usd)}</span>.
            </h1>
          </div>
          {/* Short screens start it below the fold; it waits there, leads at the surface, and drops when it scrolls in. */}
          <Reveal className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <Soundings
              tokens={byCap.map((x) => ({
                id: x.id,
                symbol: x.symbol,
                marketCapUsd: x.marketCapUsd,
                ...x.depth,
                ...(x.problem ? { problem: x.problem.kind } : {}),
              }))}
              marketCapUsd={t.marketCapUsd}
              sums={{ d2: t.depth2Usd, d5: t.depth5Usd, d10: t.depth10Usd }}
            />
          </Reveal>
          <div className="lg:col-start-1">
            {/* Measures in em, not ch: 62 Plex Sans digits are 37.2em, and an em does not change when the webfont swaps in. */}
            <p className="max-w-[37.2em] text-lead text-muted">
              That is about $1 in every ${oneIn(t.ratio5)}: like a house valued at $1M whose buyers, today, would pay near full price for{" "}
              {usd(1e6 * t.ratio5)} of it. <Term k="market cap">Market cap</Term> is the price tag. <Term k="real depth">Real Depth</Term> is what buyers
              will actually take: the biggest single sale that still pays back at least 95¢ per $1, according to a live <Term k="jupiter" />{" "}
              <Term k="quote" />.
            </p>
            {/* Judges open the site first: the demo is one jump away, right under the headline's reading, inside the first screen. */}
            <a
              href="#demo"
              className="demo-link mt-5 inline-flex items-center gap-2 rounded-pill border border-line-strong bg-surface px-3.5 py-1.5 text-small font-medium text-ink hover:border-accent hover:text-accent"
            >
              {/* U+FE0E keeps the triangle a text glyph, not a phone's emoji button. */}
              <span aria-hidden="true" className="demo-play text-accent">
                {"▶︎"}
              </span>
              Watch the 3-min demo
              <span className="ledger font-normal text-muted">{clock(DEMO.seconds)}</span>
            </a>
            {sol?.depth.d5 && (
              <p className="mt-5 max-w-[37.2em] text-small text-muted">
                {/* The comparison stays on one line, so the break falls in the same place before and after the webfont. */}
                For scale: SOL alone takes a single {usd(sol.depth.d5)} sale keeping 95¢,{" "}
                <span className="whitespace-nowrap">
                  {(sol.depth.d5 / t.depth5Usd).toFixed(1)} times all {t.tokens} tokens combined.
                </span>{" "}
                <Link href={`/token/${sol.id}`} className="link">
                  See its quotes
                </Link>
              </p>
            )}
            {/* What the headline is not: right where it is read, not only on /method. */}
            <p className="mt-3 max-w-[37.2em] border-l-2 border-line-strong pl-3 text-caption text-muted">
              How to read it: each token is quoted on its own, and the total adds those separate quotes. It is not what selling all{" "}
              {t.tokens} at once would raise, and a quote is not a trade. Solana only: buyers on other chains and on centralised exchanges
              are not counted.{" "}
              <Link href="/method" className="link">
                The method
              </Link>
            </p>
          </div>
        </div>
        {/* The reader sounds it at their own loss and size; the soundings above follow. */}
        <SoundItYourself
          marketCapUsd={t.marketCapUsd}
          sums={{ d2: t.depth2Usd, d5: t.depth5Usd, d10: t.depth10Usd }}
          tokens={byCap.map((x) => ({ id: x.id, symbol: x.symbol, ...x.depth }))}
          site={SITE}
        />
      </section>

      <section id="demo" aria-labelledby="demo-h" className="mt-16 scroll-mt-6">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <h2 id="demo-h" className="font-display text-h2 font-[380]">
            Watch the 3-minute demo
          </h2>
          <p className="max-w-[52ch] text-small text-muted">
            A walk through the site in {clock(DEMO.seconds)}: the headline, sounding it yourself, the cliff, the index and one token&apos;s
            quotes. Nothing downloads until you press play.
          </p>
        </div>
        <figure className="mt-5 rounded-card border border-line bg-surface p-2 sm:p-4">
          <video
            controls
            preload="none"
            playsInline
            poster={DEMO.poster}
            src={DEMO.src}
            width={DEMO.width}
            height={DEMO.height}
            aria-label={`Real Depth Index demo, ${clock(DEMO.seconds)}`}
            className="block aspect-video h-auto w-full rounded-[0.5rem] bg-sunk"
          >
            <a href={DEMO.src} className="link">
              Download the demo video
            </a>
          </video>
          <figcaption className="mt-3 flex flex-wrap gap-x-5 gap-y-1 px-2 pb-1 text-small text-muted">
            <span>
              Running time <span className="ledger text-ink">{clock(DEMO.seconds)}</span> · captions in the picture
            </span>
          </figcaption>
        </figure>
      </section>

      {walk && <HowItWorks w={walk} />}

      <SellOne tokens={sellTokens(byCap, sol)} initial={walk?.t.id ?? byCap[0].id} />

      <section aria-labelledby="findings-h" className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <h2 id="findings-h" className="font-display text-h2 font-[380]">
            Four surprises in this snapshot
          </h2>
          <p className="max-w-[52ch] text-small text-muted">
            In each picture, every bar is one of the {t.tokens} tokens, biggest on paper first. Above the waterline: what it is worth on
            paper. Below: the biggest single sale that keeps 95¢. A tall bar on a short root is big but shallow. Red dot: not even $1,000.
          </p>
        </div>
        <Reveal>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {f.upset && (
              <Surprise
                href={`/token/${f.upset.small.id}`}
                kicker="Size is not depth"
                headline={
                  <>
                    <Untrusted text={f.upset.small.symbol} /> takes a bigger sale than <Untrusted text={f.upset.big.symbol} />, a token{" "}
                    {Math.round(f.upset.sizeMultiple)} times its size.
                  </>
                }
                picture={<Waterline rows={capRows(s.tokens)} hi={[f.upset.small.id, f.upset.big.id]} label={waterLabel} />}
              >
                <Untrusted text={f.upset.small.symbol} /> is {usd(f.upset.small.marketCapUsd)} on paper and takes a single{" "}
                {usd(f.upset.small.depth.d5)} sale keeping 95¢. <Untrusted text={f.upset.big.symbol} />, at {usd(f.upset.big.marketCapUsd)},
                takes {f.upset.big.depth.d5 ? usd(f.upset.big.depth.d5) : "nothing"}.
              </Surprise>
            )}
            {f.sinker && (
              <Surprise
                href={`/token/${f.sinker.t.id}`}
                kicker="Shallower than its size"
                headline={
                  <>
                    <Untrusted text={f.sinker.t.symbol} /> is {ordinal(f.sinker.capRank)} on paper, {ordinal(f.sinker.depthRank)} to a seller.
                  </>
                }
                picture={<Waterline rows={capRows(s.tokens)} hi={[f.sinker.t.id]} label={waterLabel} />}
              >
                Worth {usd(f.sinker.t.marketCapUsd)}, it takes a single {usd(f.sinker.t.depth.d5)} sale keeping 95¢: {pct(depthRatio(f.sinker.t))}{" "}
                of its value. {smallerDeeper} smaller tokens take a bigger sale.
              </Surprise>
            )}
            {f.climber && (
              <Surprise
                href={`/token/${f.climber.t.id}`}
                kicker="Deeper than its size"
                headline={
                  <>
                    <Untrusted text={f.climber.t.symbol} /> is {ordinal(f.climber.capRank)} on paper, {ordinal(f.climber.depthRank)} to a
                    seller.
                  </>
                }
                picture={<Waterline rows={capRows(s.tokens)} hi={[f.climber.t.id]} label={waterLabel} />}
              >
                Only {usd(f.climber.t.marketCapUsd)} on paper, yet it takes a single {usd(f.climber.t.depth.d5)} sale keeping 95¢:{" "}
                {pct(depthRatio(f.climber.t))} of its value.
              </Surprise>
            )}
            {liq.thinnest && (
              <Surprise
                href={`/token/${liq.thinnest.t.id}`}
                kicker="Money in pools is not money for you"
                headline={
                  <>
                    <Untrusted text={liq.thinnest.t.symbol} />
                    &apos;s pools hold {usd(liq.thinnest.reserveUsd)}.{" "}
                    {liq.thinnest.depth5Usd
                      ? `One sale keeping 95¢ reaches ${usd(liq.thinnest.depth5Usd)} of it.`
                      : "Yet not even a $1,000 sale keeps 95¢."}
                  </>
                }
                picture={
                  <Waterline
                    rows={poolRows(s.tokens)}
                    hi={[liq.thinnest.t.id]}
                    label={{ above: "↑ money in its pools (CoinGecko onchain)", below: "↓ biggest single sale keeping 95¢" }}
                  />
                }
              >
                Here the bars above the line are each token&apos;s pools, as CoinGecko&apos;s onchain data reports them. Pools count both
                sides at every price; a seller only meets the buyers near today&apos;s price.
                {liq.thinnest.depth5Usd
                  ? ` One sale uses ${pct(liq.thinnest.usable)} of it.`
                  : thinFirst
                    ? ` A ${usd(thinFirst.usd)} sale got back ${usdExact(thinFirst.outUsdc)}.`
                    : ""}
              </Surprise>
            )}
          </div>
        </Reveal>
        {f.dry.length > 0 && (
          <p className="mt-6 max-w-[70ch] text-body text-muted">
            <span className="font-medium text-dry">
              {f.dry.length} of {t.tokens}
            </span>{" "}
            couldn&apos;t take even a $1,000 sale and pay back 95¢ per $1:{" "}
            {f.dry.map((d, i) => (
              <span key={d.id}>
                {i > 0 && (i === f.dry.length - 1 ? " and " : ", ")}
                <Link href={`/token/${d.id}`} className="link ledger">
                  <Untrusted text={d.symbol} max={12} />
                </Link>{" "}
                ({usd(d.marketCapUsd)})
              </span>
            ))}
            .
          </p>
        )}
      </section>

      {m && prev && (
        <section aria-label={`Since ${since}`} className="mt-16">
          <div className="grid gap-6 rounded-card border border-line bg-surface p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:items-center">
            <div>
              <p className="text-caption font-medium uppercase tracking-[0.08em] text-accent">Since {since}</p>
              <p className="mt-2 text-body">
                One sale of each, at 5%:{" "}
                <span className="ledger font-medium">
                  {usd(m.depth5Before)} to {usd(m.depth5Now)}
                </span>{" "}
                <span className="ledger" style={{ color: m.depth5Now >= m.depth5Before ? "var(--color-deep)" : "var(--color-dry)" }}>
                  ({change(m.depth5Before ? m.depth5Now / m.depth5Before : null)})
                </span>
                . {m.changed.filter((x) => x.kind === "deeper" || x.kind === "refloated").length} tokens got deeper,{" "}
                {m.changed.filter((x) => x.kind === "shallower" || x.kind === "dried").length} shallower.
              </p>
              {note && (
                <p className="mt-3 text-small">
                  <Link href={`/notes/${note.date}`} className="link">
                    Read the note for {day(note.date)}
                  </Link>
                </p>
              )}
            </div>
            {entries.length >= 2 && <IndexHistory entries={entries} />}
          </div>
        </section>
      )}

      {wk && <WeekView w={wk} />}

      <section aria-labelledby="chart-h" className="mt-14">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <h2 id="chart-h" className="font-display text-h2 font-[380]">
            Every token on one chart
          </h2>
          <p className="max-w-[52ch] text-small text-muted">
            Each mark is a token. Further right: bigger on paper. Higher: deeper, a bigger single sale keeps 95¢. If size bought
            depth, the marks would sit in a neat line; they scatter. The dashed contours mark one sale as a share of the token&apos;s value:
            the bluer the water, the smaller that share.
          </p>
        </div>
        <Reveal>
        <figure className="mt-5 rounded-card border border-line bg-surface p-2 sm:p-4">
          <div className="hidden sm:block">
            <DepthChart tokens={s.tokens} size="wide" notes={chartNotes} />
          </div>
          <div className="sm:hidden">
            <DepthChart tokens={s.tokens} size="narrow" notes={chartNotes} />
          </div>
          <figcaption className="mt-3 flex flex-wrap gap-x-5 gap-y-2 px-2 pb-1">
            <BandBadge band="deep" />
            <BandBadge band="moderate" />
            <BandBadge band="shallow" />
            <BandBadge band="dry" />
          </figcaption>
        </figure>
        </Reveal>
      </section>

      <section aria-labelledby="cliff-h" className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <h2 id="cliff-h" className="font-display text-h2 font-[380]">
            The cliff
          </h2>
          <p className="max-w-[52ch] text-small text-muted">
            Each line is one token. Left to right, the sale grows; the line shows how many cents of every dollar come back. A flat line is a
            deep market. Where it drops off the edge, the buyers ran out. Every bend is a recorded quote.
          </p>
        </div>
        <Reveal>
        <figure className="mt-5 rounded-card border border-line bg-surface p-2 sm:p-4">
          <div className="hidden sm:block">
            <CliffChart tokens={s.tokens} benchmark={sol} highlight={highlight} size="wide" />
          </div>
          <div className="sm:hidden">
            <CliffChart tokens={s.tokens} benchmark={sol} highlight={highlight} size="narrow" />
          </div>
          <figcaption className="mt-3 flex flex-wrap gap-x-5 gap-y-2 px-2 pb-1 text-small text-muted">
            <span>
              In colour: SOL (dashed), the two largest tokens and the ones in the surprises above. Grey: the other tokens; point at one to
              see whose it is. A line that ends on the red floor kept less than 80¢.
            </span>
          </figcaption>
        </figure>
        </Reveal>
      </section>


      {liq.rows.length > 0 && (
        <section aria-labelledby="liq-h" className="mt-16">
          <div className="grid gap-x-10 gap-y-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
            <div>
              <h2 id="liq-h" className="font-display text-h2 font-[380]">
                Reported liquidity, usable liquidity
              </h2>
              <p className="mt-4 text-body text-muted">
                CoinGecko&apos;s onchain data says the pools of these {liq.rows.length} tokens hold{" "}
                <span className="ledger text-ink">{usd(liq.reserveUsd)}</span>. One sale of each, keeping 95¢ per $1, uses{" "}
                <span className="ledger text-ink">{usd(liq.depth5Usd)}</span> of it:{" "}
                <span className="ledger text-ink">{pct(liq.usable)}</span>.
              </p>
              <p className="mt-3 text-small text-muted">
                Pool reserves count both sides of every pool, at every price the pool covers. A seller only meets the buy side, near the
                current price. The blue sliver is what a live Jupiter quote says one sale can actually use.
              </p>
            </div>
            <div className="rounded-card border border-line bg-surface p-4 sm:p-5">
              <p className="text-caption text-muted">Ten largest pool reserves · in pools · one sale at 5% · share used</p>
              <Reveal className="mt-3">
                <LiquidityBars view={liq} />
              </Reveal>
            </div>
          </div>
        </section>
      )}

      {pr && <PredictorView run={pr} />}

      {m && prev && (
        <section aria-labelledby="moves-h" className="mt-16">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
            <h2 id="moves-h" className="font-display text-h2 font-[380]">
              Since the last sounding
            </h2>
            <p className="text-small text-muted">
              {slotLabel(prev.entry.slot)} against {utc(s.startedAt)} · Real Depth at 5%
            </p>
          </div>
          <div className="mt-6 grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <MoverList m={m} />
            <div className="text-body text-muted">
              <p>
                The ladder has steps ($1k, $2k, $5k, $10k and so on), so a token&apos;s Real Depth moves when it crosses one. A change here is a
                different quote, not a model.
              </p>
              {(m.joined.length > 0 || m.left.length > 0) && (
                <p className="mt-3">
                  {m.joined.length > 0 && (
                    <>
                      New in the index:{" "}
                      {m.joined.map((x, i) => (
                        <span key={x.id}>
                          {i > 0 && ", "}
                          <Link href={`/token/${x.id}`} className="link ledger">
                            <Untrusted text={x.symbol} max={12} />
                          </Link>
                        </span>
                      ))}
                      .{" "}
                    </>
                  )}
                  {m.left.length > 0 && (
                    <>
                      Left:{" "}
                      {m.left.map((x, i) => (
                        <span key={x.id} className="ledger">
                          {i > 0 && ", "}
                          <Untrusted text={x.symbol} max={12} />
                        </span>
                      ))}
                      .
                    </>
                  )}
                </p>
              )}
              <p className="mt-3">
                <Link href="/notes" className="link">
                  Every daily note
                </Link>
              </p>
            </div>
          </div>
        </section>
      )}

      <section aria-labelledby="where-h" className="mt-16">
        <h2 id="where-h" className="font-display text-h2 font-[380]">
          Where the depth is
        </h2>
        <div className="mt-6 grid gap-x-10 gap-y-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div>
            <h3 className="text-title font-medium">By sector</h3>
            <p className="mt-1 text-small text-muted">Sectors from CoinGecko categories. Largest market cap first.</p>
            <Reveal className="mt-4">
              <SectorTable rows={sectors} />
            </Reveal>
          </div>
          <div>
            <h3 className="text-title font-medium">By Solana venue</h3>
            <p className="mt-1 text-small text-muted">
              {venues.attributedUsd > 0
                ? `Where each token's largest 5% sale is routed first, split by Jupiter's route shares. ${usd(venues.attributedUsd)} of one-sale depth, by DEX.`
                : "Venue splits are recorded from the six-hourly snapshots on."}
            </p>
            {venues.rows.length > 0 && (
              <Reveal className="mt-4">
                <VenueBars view={venues} />
              </Reveal>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="table-h" className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
          <h2 id="table-h" className="font-display text-h2 font-[380]">
            The index
          </h2>
          <p className="text-small text-muted">
            Ranked by Real Depth at 5% · sounded {utc(s.finishedAt)} ·{" "}
            <Link href="/data" className="link">
              CSV and JSON
            </Link>
          </p>
        </div>
        <div className="mt-6">
          <IndexTable rows={indexRows(s, prev?.s ?? null)} since={since} />
        </div>
        <p className="mt-6 max-w-[70ch] text-small text-muted">
          Why these {t.tokens}? The largest Solana-native tokens on CoinGecko, after leaving out {s.excluded.length} bigger coins whose depth on
          Solana doesn&apos;t measure market risk: stablecoins, wrapped and bridged assets, liquid-staked SOL, vault shares and tokenized
          off-chain assets.{" "}
          <Link href="/method" className="link">
            Read the method and every exclusion
          </Link>
        </p>
      </section>
    </div>
  );
}

/** The liquidity card's waterline: above, each token's pools as CoinGecko reports them; below, one sale at 95¢. */
function poolRows(tokens: TokenSnapshot[]): WaterRow[] {
  return [...tokens]
    .sort((a, b) => b.marketCapUsd - a.marketCapUsd)
    .map((t) => ({ id: t.id, symbol: t.symbol, above: t.onchain?.reserveUsd ?? 0, below: t.depth.d5 }));
}

/** Every index token, biggest on paper first, then SOL, each with its stored quotes for the "your turn" picker. */
function sellTokens(byCap: TokenSnapshot[], sol: TokenSnapshot | null): SellToken[] {
  const one = (t: TokenSnapshot, benchmark = false): SellToken => ({
    id: t.id,
    symbol: t.symbol,
    name: t.name,
    marketCapUsd: t.marketCapUsd,
    d5: t.depth.d5,
    benchmark,
    quotes: [...t.soundings]
      .sort((a, b) => a.usd - b.usd)
      .map((q) => ({ usd: q.usd, outUsdc: q.outUsdc, kept: q.kept, ...(q.noRoute ? { noRoute: true } : {}) })),
  });
  return [...byCap.map((t) => one(t)), ...(sol ? [one(sol, true)] : [])];
}

const waterLabel = { above: "↑ worth on paper (market cap)", below: "↓ biggest single sale keeping 95¢" };
