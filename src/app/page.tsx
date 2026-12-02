import Link from "next/link";
import { DepthChart } from "@/components/depth-chart";
import { DepthTable } from "@/components/depth-table";
import { BandBadge, Untrusted } from "@/components/marks";
import { latest } from "@/lib/data";
import { totals } from "@/lib/depth";
import { day, oneIn, pct, usd, utc } from "@/lib/format";
import { findings, ordinal } from "@/lib/insights";

export default function IndexPage() {
  const s = latest();
  const t = totals(s.tokens);
  const f = findings(s.tokens);
  const sol = s.benchmark;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <section aria-labelledby="headline" className="pt-6 sm:pt-10">
        <p className="ledger text-caption uppercase tracking-[0.12em] text-muted">
          Real Depth Index · snapshot of {day(s.date)}
        </p>
        <h1 id="headline" className="mt-4 max-w-4xl font-display text-h1 font-[380] tracking-[-0.015em]">
          Solana&apos;s {t.tokens} largest tokens are worth {usd(t.marketCapUsd)} on paper. Sell each one once, losing at most 5%, and you
          raise {usd(t.depth5Usd)}.
        </h1>
        <p className="mt-6 max-w-[62ch] text-lead text-muted">
          That is {pct(t.ratio5)} of their market cap, about $1 in every ${oneIn(t.ratio5)}. Market cap is what a token is worth on paper.{" "}
          <strong className="font-medium text-ink">Real Depth</strong> is the largest single sale a live Jupiter quote says the market can take
          today.
        </p>
        {sol?.depth.d5 && (
          <p className="mt-3 max-w-[62ch] text-small text-muted">
            For scale: SOL itself, at {usd(sol.marketCapUsd)}, takes a single {usd(sol.depth.d5)} sale while keeping 95%.{" "}
            <Link href={`/token/${sol.id}`} className="link">
              See its soundings
            </Link>
          </p>
        )}
      </section>

      <section aria-labelledby="chart-h" className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <h2 id="chart-h" className="font-display text-h2 font-[380]">
            The chart
          </h2>
          <p className="max-w-[52ch] text-small text-muted">
            Each mark is a token: market cap across, Real Depth at 5% down the sounding line. Dashed lines are depth contours, the share of
            market cap one sale can take. Bluer water is shallower.
          </p>
        </div>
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
      </section>

      <section aria-labelledby="findings-h" className="mt-16">
        <h2 id="findings-h" className="font-display text-h2 font-[380]">
          What this snapshot shows
        </h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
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
          <DepthTable tokens={s.tokens} />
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
