import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyEmbed } from "@/components/copy-embed";
import { Trend } from "@/components/views";
import { Arrow, BAND_COLOR, BandBadge, Untrusted } from "@/components/marks";
import { allTokens, history, latest, previous, snapshotIndex } from "@/lib/data";
import { band, depthRatio, LOSSES, ranks } from "@/lib/depth";
import { change, count, day, groups, kept, pct, price, slotLabel, tokenAmount, usd, usdExact, utc } from "@/lib/format";
import { EMBED, embedCode } from "@/lib/site";
import { depthSounding, moveKind } from "@/lib/views";
import { tokenRun, type TokenRun } from "@/lib/week";
import type { Sounding, TokenSnapshot, VenueShare } from "@/lib/types";

export const dynamicParams = false;

export function generateStaticParams() {
  return allTokens().map((t) => ({ id: t.id }));
}

function find(id: string): TokenSnapshot | undefined {
  return allTokens().find((t) => t.id === id);
}

export async function generateMetadata({ params }: PageProps<"/token/[id]">): Promise<Metadata> {
  const t = find((await params).id);
  if (!t) return {};
  return {
    title: `${t.symbol}: Real Depth`,
    description: `${t.symbol} is worth ${usd(t.marketCapUsd)} on paper. The largest single sale a live Jupiter quote says keeps 95%: ${t.depth.d5 ? usd(t.depth.d5) : "none"}.`,
  };
}

export default async function TokenPage({ params }: PageProps<"/token/[id]">) {
  const s = latest();
  const t = find((await params).id);
  if (!t) notFound();
  const isBenchmark = s.benchmark?.id === t.id;
  const rk = isBenchmark ? null : ranks(s.tokens).get(t.id)!;
  const ratio = depthRatio(t);
  const b = band(ratio, t.depth.d5);
  const sorted = [...t.soundings].sort((a, b2) => a.usd - b2.usd);
  const next = t.depth.d5 ? sorted.find((x) => x.usd > t.depth.d5!) : sorted[0];
  const h = history(t.id);
  const run = tokenRun(h, snapshotIndex().length);
  const prev = previous();
  const before = prev ? (isBenchmark ? prev.s.benchmark : prev.s.tokens.find((x) => x.id === t.id)) : undefined;
  const kind = before && !before.problem && !t.problem ? moveKind(t.depth.d5, before.depth.d5) : null;
  const atDepth = depthSounding(t);
  const oc = t.onchain;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <Link href="/" className="inline-flex items-center gap-1.5 text-small text-muted hover:text-ink">
        <Arrow dir="right" className="rotate-180" />
        The index
      </Link>

      <section aria-labelledby="headline" className="pt-6">
        <p className="ledger text-caption uppercase tracking-[0.12em] text-muted">
          <Untrusted text={t.name} max={28} /> · {t.sector} · {isBenchmark ? "benchmark, outside the index" : `snapshot of ${day(s.date)}`}
        </p>
        <h1 id="headline" className="mt-4 max-w-4xl font-display text-h1 font-[380] tracking-[-0.015em]">
          <Untrusted text={t.symbol} max={12} />: {usd(t.marketCapUsd)} on paper. <Verdict t={t} />
        </h1>
        {next && !t.problem && (
          <p className="mt-6 max-w-[62ch] text-lead text-muted">
            {t.depth.d5 ? "The next size up, " : "The smallest sale, "}
            {usd(next.usd)}, {next.noRoute ? "found no route at all." : `would have kept ${kept(next.kept)}: ${usdExact(next.outUsdc)} in USDC.`}
          </p>
        )}
        {prev && before && kind && (
          <p className="mt-3 max-w-[62ch] text-small text-muted">
            Since {slotLabel(prev.entry.slot)}:{" "}
            {kind === "same" ? (
              <>Real Depth at 5% unchanged at {before.depth.d5 ? usd(before.depth.d5) : "none"}.</>
            ) : (
              <>
                Real Depth at 5% went from {before.depth.d5 ? usd(before.depth.d5) : "none"} to {t.depth.d5 ? usd(t.depth.d5) : "none"}{" "}
                <span
                  className="ledger"
                  style={{ color: kind === "deeper" || kind === "refloated" ? "var(--color-deep)" : "var(--color-dry)" }}
                >
                  ({kind === "deeper" || kind === "shallower" ? change(t.depth.d5! / before.depth.d5!) : kind})
                </span>
                .
              </>
            )}
          </p>
        )}
      </section>

      <dl className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Real Depth at 2%" value={t.depth.d2 ? usd(t.depth.d2) : "none"} note="largest sale keeping 98%" />
        <Stat
          label="Real Depth at 5%"
          value={t.depth.d5 ? usd(t.depth.d5) : "none"}
          note={<BandBadge band={b} />}
          accent={BAND_COLOR[b]}
        />
        <Stat label="Real Depth at 10%" value={t.depth.d10 ? usd(t.depth.d10) : "none"} note="largest sale keeping 90%" />
        <Stat
          label="Share of market cap"
          value={pct(ratio)}
          note={rk ? `${rk.depth} of ${s.tokens.length} by depth · ${rk.cap} by market cap` : "SOL is the yardstick, not ranked"}
        />
      </dl>

      {t.multichain && (
        <p className="mt-6 max-w-[70ch] rounded-card border border-line bg-surface px-4 py-3 text-small text-muted">
          <Untrusted text={t.symbol} max={12} /> also has contracts on other chains. This measures one sale on Solana only; buyers elsewhere are
          not counted.
        </p>
      )}

      <section aria-labelledby="soundings-h" className="mt-14">
        <h2 id="soundings-h" className="font-display text-h2 font-[380]">
          The soundings
        </h2>
        <p className="mt-3 max-w-[66ch] text-body text-muted">
          Each line is one live Jupiter quote to sell that much <Untrusted text={t.symbol} max={12} />, valued at the CoinGecko price, into
          USDC. The bar shows how much of the value came back, from 80% to 100%: blue stayed within 5%, ochre within 10%, red lost more.
          Sounding stops once a sale keeps less than 90%.
        </p>
        {t.problem ? (
          <div className="mt-6 rounded-card border border-dashed border-line-strong bg-surface p-6">
            <p className="ledger text-caption text-dry">{t.problem.kind === "no-route" ? "no route" : "quote failed"}</p>
            <p className="mt-2 text-body">
              {t.problem.kind === "no-route"
                ? "Jupiter found no route to sell even $1,000 of it for USDC. On Solana today, one sale of any size can't be quoted."
                : "The quote service didn't answer for this token in this snapshot. It is sounded again in the next one."}
            </p>
          </div>
        ) : (
          <>
            <Ladder t={t} />
            {atDepth?.venues && atDepth.venues.length > 0 && <Venues sale={atDepth.usd} venues={atDepth.venues} symbol={t.symbol} />}
          </>
        )}
      </section>

      {oc && (
        <section aria-labelledby="pools-h" className="mt-14">
          <h2 id="pools-h" className="font-display text-h2 font-[380]">
            On the pools
          </h2>
          <p className="mt-3 max-w-[66ch] text-body text-muted">
            What CoinGecko&apos;s onchain data reports for this mint, fetched with the snapshot.
            {oc.reserveUsd && !t.problem
              ? ` Its pools hold ${usd(oc.reserveUsd)}; one sale at 5% uses ${t.depth.d5 ? `${usd(t.depth.d5)} of it, ${pct(t.depth.d5 / oc.reserveUsd)}` : "none of it"}.`
              : ""}
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Stat label="In pools (both sides)" value={usd(oc.reserveUsd)} note="total_reserve_in_usd" />
            <Stat label="Volume, 24 hours" value={usd(oc.volume24hUsd)} note="volume_usd.h24" />
            <Stat label="Holders" value={count(oc.holders)} note={oc.top10Pct !== null ? `top 10 hold ${oc.top10Pct.toFixed(1)}%` : "holders.count"} />
            <Stat label="GeckoTerminal score" value={oc.gtScore !== null ? `${Math.round(oc.gtScore)} / 100` : "n/a"} note="gt_score" />
          </dl>
          <p className="mt-4 text-small text-muted">
            {oc.topPool && (
              <>
                Largest pool: <Untrusted text={oc.topPool.name} max={30} className="ledger" /> on <Untrusted text={oc.topPool.dex} max={24} />, holding{" "}
                {usd(oc.topPool.reserveUsd)}.{" "}
              </>
            )}
            {typeof oc.priceUsd === "number" && oc.priceUsd > 0 && (
              <>
                Pool price {price(oc.priceUsd)} against the CoinGecko price {price(t.priceUsd)} used for every quote (
                {change(oc.priceUsd / t.priceUsd)}).
              </>
            )}
          </p>
        </section>
      )}

      <section aria-labelledby="history-h" className="mt-14">
        <h2 id="history-h" className="font-display text-h2 font-[380]">
          Over time
        </h2>
        {run && <RunSummary run={run} />}
        {h.length >= 2 ? (
          <HistoryLine points={h} symbol={t.symbol} />
        ) : (
          <div className="mt-4 max-w-[66ch] rounded-card border border-dashed border-line-strong p-5 text-body text-muted">
            One snapshot so far, from {day(h[0]?.slot.slice(0, 10) ?? s.date)}. The line appears from the second snapshot; every one stays in the{" "}
            <Link href="/data" className="link">
              public files
            </Link>
            .
          </div>
        )}
      </section>

      <section aria-labelledby="embed-h" className="mt-14">
        <h2 id="embed-h" className="font-display text-h2 font-[380]">
          Put this card on your page
        </h2>
        <p className="mt-3 max-w-[66ch] text-body text-muted">
          A live card with <Untrusted text={t.symbol} max={12} />
          &apos;s Real Depth from the newest snapshot. It updates with every sounding and links back here.
        </p>
        <div className="mt-6 grid gap-6 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-start">
          <iframe
            src={`/embed/${t.id}`}
            title={`${t.symbol} Real Depth card`}
            width={EMBED.width}
            height={EMBED.height}
            loading="lazy"
            className="max-w-full rounded-card border-0"
          />
          <CopyEmbed code={embedCode(t.id, t.symbol)} />
        </div>
      </section>

      <section aria-labelledby="facts-h" className="mt-14">
        <h2 id="facts-h" className="font-display text-h2 font-[380]">
          Facts behind it
        </h2>
        <dl className="mt-5 grid gap-x-8 gap-y-4 text-small sm:grid-cols-2">
          <Fact label="Mint">
            <span aria-hidden="true" className="ledger flex flex-wrap gap-x-1.5">
              {groups(t.mint).map((g, i) => (
                <span key={i}>{g}</span>
              ))}
            </span>
            <span className="sr-only">{t.mint}</span>
          </Fact>
          <Fact label="Price used">
            <span className="ledger">{price(t.priceUsd)}</span> from CoinGecko{t.priceUpdatedAt ? `, updated ${utc(t.priceUpdatedAt)}` : ""}
          </Fact>
          <Fact label="Market cap">
            <span className="ledger">{usd(t.marketCapUsd)}</span> (CoinGecko{t.marketCapRank ? `, #${t.marketCapRank} across all chains` : ""})
          </Fact>
          <Fact label="Check it yourself">
            <a className="link" href={`https://www.coingecko.com/en/coins/${t.id}`} target="_blank" rel="noopener noreferrer">
              CoinGecko
            </a>
            {" · "}
            <a className="link" href={`https://solscan.io/token/${t.mint}`} target="_blank" rel="noopener noreferrer">
              Solscan
            </a>
            {" · "}
            <a className="link" href={`https://jup.ag/swap/${t.mint}-USDC`} target="_blank" rel="noopener noreferrer">
              Jupiter
            </a>
          </Fact>
        </dl>
      </section>
    </div>
  );
}

function Verdict({ t }: { t: TokenSnapshot }) {
  if (t.problem?.kind === "no-route") return <>Jupiter finds no route to sell it for USDC.</>;
  if (t.problem) return <>This snapshot couldn&apos;t sound it.</>;
  if (t.capped) return <>Even a {usd(t.soundings.at(-1)!.usd)} sale keeps {kept(t.soundings.at(-1)!.kept)}.</>;
  if (!t.depth.d5) return <>Not even a $1,000 sale keeps 95%.</>;
  return <>One sale of {usd(t.depth.d5)} keeps 95%.</>;
}

/** Where the Real Depth sale is routed: one line closed, the shares as bars when opened. */
function Venues({ sale, venues, symbol }: { sale: number; venues: VenueShare[]; symbol: string }) {
  const [top, ...rest] = [...venues].sort((a, b) => b.share - a.share);
  return (
    <details className="mt-3 rounded-card border border-line bg-surface p-4 text-small">
      <summary className="cursor-pointer">
        <span className="font-medium">Where the {usd(sale)} sale is routed:</span>{" "}
        <span className="text-muted">
          <Untrusted text={top.label} max={22} /> {Math.round(top.share * 100)}%
          {rest.length > 0 && <>, {rest.length === 1 ? "1 more venue" : `${rest.length} more venues`}</>}
        </span>
      </summary>
      <p className="mt-4 max-w-[66ch] text-muted">
        The Solana venues Jupiter routes the Real Depth sale through first, as a share of the <Untrusted text={symbol} max={12} /> sold.
        Later hops, if any, trade what it was swapped into.
      </p>
      <ul className="mt-4 max-w-2xl space-y-2.5">
        {[top, ...rest].map((v) => (
          <li key={v.label} className="grid grid-cols-[minmax(7rem,10rem)_1fr_3.5rem] items-center gap-3">
            <span className="ledger truncate">
              <Untrusted text={v.label} max={22} />
            </span>
            <span className="relative h-5 rounded-sm bg-sunk" aria-hidden="true">
              <span className="absolute inset-y-1 left-0 rounded-sm bg-deep/85" style={{ width: `${v.share * 100}%` }} />
            </span>
            <span className="ledger text-right">{Math.round(v.share * 100)}%</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function Stat({ label, value, note, accent }: { label: string; value: string; note: React.ReactNode; accent?: string }) {
  return (
    <div className="rounded-card border border-line bg-surface p-4 sm:p-5">
      <dt className="text-small text-muted">{label}</dt>
      <dd className="ledger mt-2 text-title font-medium" style={accent ? { color: accent } : undefined}>
        {value}
      </dd>
      <dd className="mt-1 text-caption text-muted">{note}</dd>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-line pt-3">
      <dt className="text-caption text-muted">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

const FLOOR = 0.8;
const pos = (k: number) => `${(Math.max(0, Math.min(1, (k - FLOOR) / (1 - FLOOR))) * 100).toFixed(2)}%`;

/** The sounding line: one rung per quote, the bar showing how much of the value came back (80% to 100%). */
function Ladder({ t }: { t: TokenSnapshot }) {
  const rows = [...t.soundings].sort((a, b) => a.usd - b.usd);
  return (
    <div className="mt-6">
      <div className="grid grid-cols-[5rem_1fr] gap-x-4 pb-2 text-caption text-muted sm:grid-cols-[6rem_1fr_8rem]" aria-hidden="true">
        <span>Sell</span>
        <span className="relative h-4">
          <span className="absolute left-0">80%</span>
          {[LOSSES.d2, LOSSES.d5, LOSSES.d10].map((l) => (
            <span key={l} className="ledger absolute -translate-x-1/2" style={{ left: pos(1 - l) }}>
              {Math.round((1 - l) * 100)}
            </span>
          ))}
        </span>
        <span className="hidden text-right sm:block">Got (USDC)</span>
      </div>
      <ol className="space-y-3 sm:space-y-2">
        {rows.map((r, i) => (
          <Rung key={r.usd} r={r} t={t} i={i} />
        ))}
      </ol>
      <details className="mt-6 rounded-card border border-line bg-surface p-4 text-small">
        <summary className="cursor-pointer font-medium">Every quote, as recorded</summary>
        <div className="mt-4 overflow-x-auto">
          <table className="ledger w-full min-w-[40rem] text-caption">
            <thead>
              <tr className="border-b border-line text-left text-muted">
                <th scope="col" className="py-1.5 pr-3 font-normal">Sell (USD)</th>
                <th scope="col" className="py-1.5 pr-3 font-normal">Tokens sold</th>
                <th scope="col" className="py-1.5 pr-3 font-normal">Got (USDC)</th>
                <th scope="col" className="py-1.5 pr-3 font-normal">Kept</th>
                <th scope="col" className="py-1.5 pr-3 font-normal">Route</th>
                <th scope="col" className="py-1.5 font-normal">Quoted at (UTC)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.usd} className="border-b border-line">
                  <td className="py-1.5 pr-3">{usd(r.usd)}</td>
                  <td className="py-1.5 pr-3">{tokenAmount(r.amountRaw, t.decimals)}</td>
                  <td className="py-1.5 pr-3">{usdExact(r.outUsdc)}</td>
                  <td className="py-1.5 pr-3">{r.noRoute ? "no route" : kept(r.kept)}</td>
                  <td className="py-1.5 pr-3">{r.route.length ? r.route.map((x) => <Untrusted key={x} text={x} max={20} className="mr-1.5" />) : "none"}</td>
                  <td className="py-1.5">{r.at.slice(11, 19)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

/** Rung colours mean one thing only: did this sale stay within 5% (ink blue), within 10% (ochre), or not (red). */
function rungColor(k: number): string {
  if (k >= 1 - LOSSES.d5) return "var(--color-deep)";
  if (k >= 1 - LOSSES.d10) return "var(--color-shallow)";
  return "var(--color-dry)";
}

function Rung({ r, t, i }: { r: Sounding; t: TokenSnapshot; i: number }) {
  const color = rungColor(r.kept);
  const isDepth = r.usd === t.depth.d5;
  return (
    <li className="grid grid-cols-[5rem_1fr] items-center gap-x-4 gap-y-1 sm:grid-cols-[6rem_1fr_8rem]">
      <span className={`ledger text-small ${isDepth ? "font-medium text-ink" : "text-muted"}`}>
        {usd(r.usd)}
        {isDepth && <span className="block font-sans text-caption font-normal text-accent">Real Depth</span>}
      </span>
      <span className="relative h-6 rounded-sm bg-sunk" aria-hidden="true">
        {[LOSSES.d2, LOSSES.d5, LOSSES.d10].map((l) => (
          <span key={l} className="absolute inset-y-0 w-px bg-line-strong/60" style={{ left: pos(1 - l) }} />
        ))}
        <span className="rv-rung absolute inset-y-1 left-0 rounded-sm" style={{ "--i": i, width: pos(r.kept), background: color, opacity: 0.85 } as React.CSSProperties} />
      </span>
      <span className="ledger col-start-2 flex items-center justify-between gap-2 text-small sm:col-start-auto sm:justify-end">
        <span className="sm:hidden" style={{ color }}>
          {r.noRoute ? "no route" : `kept ${kept(r.kept)}`}
        </span>
        <span className="text-muted sm:text-ink">{r.noRoute ? "no route" : usd(r.outUsdc)}</span>
      </span>
      <span className="sr-only">
        Selling {usd(r.usd)} {r.noRoute ? "found no route" : `returned ${usdExact(r.outUsdc)}, keeping ${kept(r.kept)}`}
        {isDepth ? ". This is the Real Depth at 5%." : "."}
      </span>
    </li>
  );
}

/** How often this token's depth moved across the stored soundings, against its paper value over the same span. */
function RunSummary({ run }: { run: TokenRun }) {
  const steps = run.count - 1;
  const since = slotLabel(run.firstSlot);
  let lead: string;
  if (run.dry === run.count) lead = "Never kept 95% on a $1,000 sale.";
  else if (run.changes === 0) lead = `The same ${usd(run.depth.last)} every time.`;
  else lead = `Changed ${run.changes} of ${steps} times.`;
  const depthMove =
    run.depth.first !== null && run.depth.last !== null && run.depth.first !== run.depth.last
      ? ` Real Depth at 5% went ${usd(run.depth.first)} → ${usd(run.depth.last)} (${change(run.depth.last / run.depth.first)}).`
      : "";
  return (
    <div className="mt-3 max-w-[66ch]">
      <p className="font-display text-title font-[380]">{lead}</p>
      <p className="mt-2 text-body text-muted">
        {run.dry === run.count ? (
          <>In every one of {run.count} soundings since {since}, a $1,000 sale lost more than 5%.</>
        ) : run.changes === 0 ? (
          <>
            In all {run.count} soundings since {since}, the largest sale keeping 95% stayed on the same rung of the ladder.
          </>
        ) : (
          <>
            Real Depth at 5% differed from the sounding before {run.changes} times in {run.count} soundings since {since}
            {run.low && run.high && run.low.usd !== run.high.usd ? (
              <>
                , between {usd(run.low.usd)} ({slotLabel(run.low.slot)}) and {usd(run.high.usd)} ({slotLabel(run.high.slot)})
              </>
            ) : null}
            {run.dry > 0 ? <>; in {run.dry} it couldn&apos;t take $1,000 at 5%</> : null}.
          </>
        )}{" "}
        Market cap over the same span: {usd(run.mcap.first)} → {usd(run.mcap.last)} ({change(run.mcap.last / run.mcap.first)}).{depthMove}
        {run.count < run.total ? <> Measured in {run.count} of {run.total} stored soundings; in the others it was outside the index or its quote failed.</> : null}
      </p>
    </div>
  );
}

function HistoryLine({ points, symbol }: { points: Array<{ slot: string; d5: number | null }>; symbol: string }) {
  return (
    <div className="mt-5 max-w-3xl rounded-card border border-line bg-surface p-4 sm:p-5">
      <Trend
        step
        points={points.map((p) => ({ slot: p.slot, value: p.d5 }))}
        label={`${symbol} Real Depth at 5% over ${points.length} snapshots: ${points.map((p) => `${slotLabel(p.slot)} ${p.d5 ? usd(p.d5) : "none"}`).join("; ")}`}
      />
      <p className="mt-3 text-caption text-muted">
        Real Depth at 5% at each snapshot, every six hours. A step means the depth crossed a rung of the ladder.
      </p>
    </div>
  );
}
