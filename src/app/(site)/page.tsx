import Link from "next/link";
import { CliffChart } from "@/components/cliff-chart";
import { DepthChart } from "@/components/depth-chart";
import { LiveSounding, SoundItYourself } from "@/components/explorer";
import { IndexTable } from "@/components/index-table";
import { Reveal } from "@/components/reveal";
import { BandBadge, Untrusted } from "@/components/marks";
import { IndexHistory, LiquidityBars, MoverList, SectorTable, VenueBars } from "@/components/views";
import { latest, notes, previous, snapshotIndex } from "@/lib/data";
import { totals } from "@/lib/depth";
import { change, day, oneIn, pct, slotLabel, usd, utc } from "@/lib/format";
import { findings, ordinal } from "@/lib/insights";
import { indexRows } from "@/lib/rows";
import { SITE } from "@/lib/site";
import { bySector, byVenue, movers, reportedVsUsable } from "@/lib/views";

export default function IndexPage() {
  const s = latest();
  const t = totals(s.tokens);
  const f = findings(s.tokens);
  const sol = s.benchmark;
  const prev = previous();
  const m = prev ? movers(s, prev.s) : null;
  const since = prev ? slotLabel(prev.entry.slot) : null;
  const entries = snapshotIndex();
  const liq = reportedVsUsable(s.tokens);
  const venues = byVenue(s.tokens);
  const sectors = bySector(s.tokens);
  const note = notes()[0];
  const byCap = [...s.tokens].sort((a, b) => b.marketCapUsd - a.marketCapUsd);
  const highlight = [
    sol?.id,
    byCap[0]?.id,
    byCap[1]?.id,
    f.climber?.t.id,
    f.sinker?.t.id,
    liq.thinnest?.t.id,
  ].filter((x): x is string => Boolean(x));

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <section aria-labelledby="headline" className="pt-6 sm:pt-10">
        <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
          <div>
            <p className="ledger text-caption uppercase tracking-[0.12em] text-muted">
              Real Depth Index · snapshot of {day(s.date)} · every six hours
            </p>
            <h1 id="headline" className="mt-4 max-w-4xl font-display text-h1 font-[380] tracking-[-0.015em]">
              Solana&apos;s {t.tokens} largest tokens are worth {usd(t.marketCapUsd)} on paper. Sell each one once, losing at most 5%, and
              you raise {usd(t.depth5Usd)}.
            </h1>
            <p className="mt-6 max-w-[62ch] text-lead text-muted">
              That is {pct(t.ratio5)} of their market cap, about $1 in every ${oneIn(t.ratio5)}. Market cap is what a token is worth on
              paper. <strong className="font-medium text-ink">Real Depth</strong> is the largest single sale a live Jupiter quote says the
              market can take right now.
            </p>
            {sol?.depth.d5 && (
              <p className="mt-3 max-w-[62ch] text-small text-muted">
                For scale: SOL itself, at {usd(sol.marketCapUsd)}, takes a single {usd(sol.depth.d5)} sale while keeping 95%.{" "}
                <Link href={`/token/${sol.id}`} className="link">
                  See its soundings
                </Link>
              </p>
            )}
            {/* What the headline is not: right where it is read, not only on /method. */}
            <p className="mt-3 max-w-[62ch] border-l-2 border-line-strong pl-3 text-caption text-muted">
              How to read it: each token is quoted on its own, and the total adds those separate quotes. It is not what selling all{" "}
              {t.tokens} at once would raise, and a quote is not a trade. Solana only: buyers on other chains and on centralised exchanges
              are not counted.{" "}
              <Link href="/method" className="link">
                The method
              </Link>
            </p>
          </div>
          {/* Below the fold on phones, the gauge waits there and drops when it scrolls in. */}
          <Reveal>
            <LiveSounding
              marketCapUsd={t.marketCapUsd}
              sums={{ d2: t.depth2Usd, d5: t.depth5Usd, d10: t.depth10Usd }}
              sol={sol ? { marketCapUsd: sol.marketCapUsd, ...sol.depth } : null}
            />
          </Reveal>
        </div>
        {/* The reader sounds it at their own loss and size; the gauge above follows. */}
        <SoundItYourself
          marketCapUsd={t.marketCapUsd}
          sums={{ d2: t.depth2Usd, d5: t.depth5Usd, d10: t.depth10Usd }}
          tokens={byCap.map((x) => ({ id: x.id, symbol: x.symbol, ...x.depth }))}
          site={SITE}
        />
        {m && prev && (
          <div className="mt-8 grid gap-6 rounded-card border border-line bg-surface p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:items-center">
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
        )}
      </section>

      <section aria-labelledby="chart-h" className="mt-14">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <h2 id="chart-h" className="font-display text-h2 font-[380]">
            The chart
          </h2>
          <p className="max-w-[52ch] text-small text-muted">
            Each mark is a token: market cap across, Real Depth at 5% down the sounding line. Dashed lines are depth contours, the share of
            market cap one sale can take. Bluer water is shallower.
          </p>
        </div>
        <Reveal>
        <figure className="mt-5 rounded-card border border-line bg-surface p-2 sm:p-4">
          <div className="hidden sm:block">
            <DepthChart tokens={s.tokens} size="wide" />
          </div>
          <div className="sm:hidden">
            <DepthChart tokens={s.tokens} size="narrow" />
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
            Each line is one token: how much of the value comes back as the sale grows. Every bend is a recorded quote. Flat means deep; where a
            line drops is where the liquidity runs out. Point at a line to see whose it is.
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
            <span>Line colour is the token&apos;s band; SOL dashed. A line that ends on the red floor kept less than 80%.</span>
            <span>
              Named: the two largest tokens, SOL, the biggest climber and sinker, and the widest gap between pools and one sale.
            </span>
          </figcaption>
        </figure>
        </Reveal>
      </section>

      <section aria-labelledby="findings-h" className="mt-16">
        <h2 id="findings-h" className="font-display text-h2 font-[380]">
          What this snapshot shows
        </h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {f.upset && (
            <Finding href={`/token/${f.upset.small.id}`} kicker="Size is not depth">
              <Untrusted text={f.upset.small.symbol} /> ({usd(f.upset.small.marketCapUsd)}) takes a bigger single sale than{" "}
              <Untrusted text={f.upset.big.symbol} />, a token {Math.round(f.upset.sizeMultiple)} times its size: {usd(f.upset.small.depth.d5)}{" "}
              against {f.upset.big.depth.d5 ? usd(f.upset.big.depth.d5) : "nothing"}.
            </Finding>
          )}
          {f.climber && (
            <Finding href={`/token/${f.climber.t.id}`} kicker="Deeper than its size">
              <Untrusted text={f.climber.t.symbol} /> is {ordinal(f.climber.capRank)} by market cap but {ordinal(f.climber.depthRank)} by Real
              Depth: one {usd(f.climber.t.depth.d5)} sale keeps 95%.
            </Finding>
          )}
          {f.sinker && (
            <Finding href={`/token/${f.sinker.t.id}`} kicker="Shallower than its size">
              <Untrusted text={f.sinker.t.symbol} /> is {ordinal(f.sinker.capRank)} by market cap at {usd(f.sinker.t.marketCapUsd)}, but{" "}
              {ordinal(f.sinker.depthRank)} by Real Depth: {usd(f.sinker.t.depth.d5)} at 5%.
            </Finding>
          )}
          {liq.thinnest && (
            <Finding href={`/token/${liq.thinnest.t.id}`} kicker="Reported is not usable">
              <Untrusted text={liq.thinnest.t.symbol} />
              &apos;s pools hold {usd(liq.thinnest.reserveUsd)}, says CoinGecko. One sale at 5% uses{" "}
              {liq.thinnest.depth5Usd ? `${usd(liq.thinnest.depth5Usd)} of it: ${pct(liq.thinnest.usable)}` : "none of it: not even $1,000 keeps 95%"}.
            </Finding>
          )}
        </div>
        {f.dry.length > 0 && (
          <p className="mt-6 max-w-[70ch] text-body text-muted">
            <span className="font-medium text-dry">
              {f.dry.length} of {t.tokens}
            </span>{" "}
            couldn&apos;t take even a $1,000 sale without losing more than 5%:{" "}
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

      {liq.rows.length > 0 && (
        <section aria-labelledby="liq-h" className="mt-16">
          <div className="grid gap-x-10 gap-y-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
            <div>
              <h2 id="liq-h" className="font-display text-h2 font-[380]">
                Reported liquidity, usable liquidity
              </h2>
              <p className="mt-4 text-body text-muted">
                CoinGecko&apos;s onchain data says the pools of these {liq.rows.length} tokens hold{" "}
                <span className="ledger text-ink">{usd(liq.reserveUsd)}</span>. One sale of each, losing at most 5%, uses{" "}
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

function Finding({ href, kicker, children }: { href: string; kicker: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="group block rounded-card border border-line bg-surface p-5 hover:border-line-strong">
      <p className="text-caption font-medium uppercase tracking-[0.08em] text-accent">{kicker}</p>
      <p className="mt-2 text-body text-ink">{children}</p>
      <p className="mt-3 text-small text-muted group-hover:text-accent">See the quotes</p>
    </Link>
  );
}
