import type { Metadata } from "next";
import Link from "next/link";
import { Untrusted } from "@/components/marks";
import { Reveal } from "@/components/reveal";
import { Term } from "@/components/term";
import { fileSize, latest, snapshotIndex } from "@/lib/data";
import { LOSSES, STOP_BELOW_KEPT } from "@/lib/depth";
import { oneIn, price, slotLabel, usd, usdExact, utc } from "@/lib/format";
import { REPO } from "@/lib/site";
import type { Sounding } from "@/lib/types";
import { CANDIDATES, CATEGORY } from "@/lib/universe";
import { nextSlotAfter, soundingLog } from "@/lib/walk";

export const metadata: Metadata = {
  title: "How it works",
  description: "One sounding of the Real Depth Index, start to finish: which tokens, which quotes, how the number is read, and where the file goes.",
};

/** "06:30:23" from an ISO time: the log's clock, in UTC. */
const clock = (iso: string) => iso.slice(11, 19);
/** Unclamped: a quote can pay back a little over $1 when the price moved between the price read and the quote. */
const cents = (k: number) => `${(k * 100).toFixed(1)}¢`;
const kb = (n: number) => `${Math.max(1, Math.round(n / 1024))} kB`;
const KEEP5 = 1 - LOSSES.d5;

export default function HowItWorksPage() {
  const s = latest();
  const log = soundingLog(s);
  const entry = snapshotIndex().at(-1)!;
  const size = fileSize(entry.file);
  const ex = log.example;
  const t = log.totals;
  const next = nextSlotAfter(entry.slot);
  const ladder = s.method.ladderUsd;

  return (
    <article className="mx-auto max-w-3xl px-4 sm:px-6">
      <p className="ledger pt-6 text-caption uppercase tracking-[0.12em] text-muted">How it works · the sounding of {slotLabel(entry.slot)}</p>
      <h1 className="mt-4 font-display text-h1 font-[380] tracking-[-0.015em]">What happens every six hours</h1>
      <p className="mt-6 text-lead text-muted">
        Four times a day, a scheduled job asks the market one question about Solana&apos;s {log.index} largest tokens: how big a sale does it
        take, right now, and still pay back 95¢ of every dollar? Below is the newest run, step by step, with its own clock and numbers. Start
        to finish, it took {log.seconds} seconds.
      </p>

      <ol className="relative mt-12 space-y-12 before:absolute before:inset-y-2 before:left-[0.4375rem] before:w-px before:bg-line-strong">
        <Step at={log.startedAt} title="The job wakes up">
          <p>
            A scheduled job on GitHub starts in a fresh machine. It runs the site&apos;s unit tests first; if one fails, nothing is measured. It
            holds one secret, the CoinGecko API key, which never reaches this website.
          </p>
          <Source href={`${REPO}/actions/workflows/snapshot.yml`}>Every run of the job</Source>
        </Step>

        <Step title="It picks the tokens">
          <p>
            It asks CoinGecko for the {CANDIDATES} largest coins in its <span className="ledger text-small">{CATEGORY}</span> category, then
            keeps only the ones whose home is Solana and whose price isn&apos;t pinned to something else: a dollar, SOL itself, or an asset held
            elsewhere. The {log.index} largest that pass are the index. This time,{" "}
            {log.setAside} bigger coins were set aside:
          </p>
          <ul className="mt-4 divide-y divide-line rounded-card border border-line bg-surface text-small">
            <SetAside
              n={log.otherChain}
              kind={
                <>
                  Another chain is home first:{" "}
                  <span className="ledger">
                    {log.chains.slice(0, 3).join(", ")}
                    {log.chains.length > 3 ? `, and ${log.chains.length - 3} more` : ""}
                  </span>
                </>
              }
            />
            {log.kinds.map((k) => (
              <SetAside key={k.kind} n={k.n} kind={k.kind} />
            ))}
          </ul>
          <p className="mt-4">SOL itself is sounded too, as the yardstick, but kept outside the index.</p>
          <Source href="/method">Every coin set aside, by name</Source>
        </Step>

        <Step title="It reads the price tag">
          <p>
            For each token, CoinGecko gives a price and a <Term k="market cap" />: what it is worth on paper. It also reports each token&apos;s{" "}
            <Term k="pool">pools</Term>, trading volume and holders. This run made {log.coingeckoCalls} calls to CoinGecko.
          </p>
        </Step>

        <Step at={log.firstQuoteAt} title="It drops the line">
          <p>
            Now the real question. For each token, it asks <Term k="jupiter" /> for a live <Term k="quote" /> to sell {usd(ladder[0])} of it into{" "}
            <Term k="usdc">USDC</Term>, then {usd(ladder[1])}, {usd(ladder[2])}, and so on up a ladder to {usd(ladder.at(-1))}. It stops once a sale pays back less than{" "}
            {Math.round(STOP_BELOW_KEPT * 100)}¢ on the dollar: past that, nothing new is learned. Nothing is bought or sold; a quote is what a
            seller would get if they pressed the button.
          </p>
          {ex && <Ladder symbol={ex.t.symbol} price={ex.t.priceUsd} rungs={ex.rungs} pass={ex.pass.usd} fail={ex.fail.usd} />}
          <p className="mt-4">
            {log.quotes} quotes like these, for {log.tokensQuoted} tokens, from {clock(log.firstQuoteAt)} to {clock(log.lastQuoteAt)} UTC:{" "}
            {log.quoteSeconds} seconds.
            {log.noRoute > 0 && (
              <>
                {" "}
                For {log.noRoute} more, Jupiter found no way to sell even {usd(ladder[0])} for USDC.
              </>
            )}
            {log.failed > 0 && <> For {log.failed}, the quote service didn&apos;t answer; they are sounded again next run.</>}
          </p>
        </Step>

        <Step title="It reads the depth">
          {ex && (
            <p>
              <Untrusted text={ex.t.symbol} />
              &apos;s <Term k="real depth">Real Depth</Term> is the last sale above the 95¢ line before the first one below it:{" "}
              <span className="ledger font-medium text-deep">{usd(ex.pass.usd)}</span>. Not {usd((ex.pass.usd + ex.fail.usd) / 2)}, not a
              curve fitted between rungs: the biggest sale a quote actually proved.
            </p>
          )}
          <p className={ex ? "mt-4" : undefined}>
            Add the {t.tokens} depths together and the {t.tokens} market caps together, and you have the headline: {usd(t.marketCapUsd)} on
            paper, {usd(t.depth5Usd)} for a seller who sells each token once and keeps 95¢. About $1 in every ${oneIn(t.ratio5)}.
            {t.dry5 > 0 && <> {t.dry5} of the tokens couldn&apos;t take even a {usd(ladder[0])} sale at 95¢; they add nothing.</>}
          </p>
          <Source href="/">The index, from this run</Source>
        </Step>

        <Step at={log.finishedAt} title="It writes everything down">
          <p>
            Every quote goes into one dated file: the size, the tokens sold, the USDC paid, the venues on the route and the second it was taken.
            The job commits it to the public repository, and the website rebuilds from it. Every number on this site is read from these files;
            none is typed by hand.
          </p>
          <p className="mt-3 text-small text-muted">
            This run&apos;s file: <span className="ledger">{entry.file}</span>, {kb(size)}.
          </p>
          <Source href={`${REPO}/blob/main/public/data/${entry.file}`}>Open the file</Source>
        </Step>

        <Step at={next} atNote="scheduled" title="And again" last>
          <p>
            The next run is scheduled for {utc(next)}. GitHub can start a run a few minutes late; every run&apos;s real time is on the page and
            in its file. After each one, the{" "}
            <Link href="/notes" className="link">
              daily notes
            </Link>{" "}
            and every token&apos;s history gain a point.
          </p>
        </Step>
      </ol>

      {ex && (
        <section aria-labelledby="check-h" className="mt-16 rounded-card border border-line bg-surface p-5 sm:p-6">
          <h2 id="check-h" className="font-display text-title font-[380]">
            Check it yourself
          </h2>
          <ul className="mt-4 space-y-3 text-body">
            <li>
              Ask Jupiter for the same sale:{" "}
              <a className="link" href={`https://jup.ag/swap/${ex.t.mint}-USDC`} target="_blank" rel="noopener noreferrer">
                sell <Untrusted text={ex.t.symbol} /> for USDC
              </a>
              . Prices move, so expect a nearby answer, not the same one.
            </li>
            <li>
              Compare the price tag with{" "}
              <a className="link" href={`https://www.coingecko.com/en/coins/${ex.t.id}`} target="_blank" rel="noopener noreferrer">
                CoinGecko&apos;s page for <Untrusted text={ex.t.symbol} />
              </a>
              .
            </li>
            <li>
              Read{" "}
              <a className="link" href={`${REPO}/blob/main/scripts/snapshot.ts`} target="_blank" rel="noopener noreferrer">
                the code that runs
              </a>
              , or{" "}
              <Link href="/data" className="link">
                download every file
              </Link>{" "}
              since the first sounding.
            </li>
          </ul>
        </section>
      )}

      <p className="mt-10 border-l-2 border-line-strong pl-3 text-small text-muted">
        What it doesn&apos;t tell you: what selling slowly, over days, would raise; what buyers on other chains or on centralised exchanges
        would pay; whether to buy or sell anything.{" "}
        <Link href="/method" className="link">
          The method and its limits
        </Link>
      </p>
    </article>
  );
}

/** One entry in the run's log: a dot on the line, its UTC time when the file records one, a title and what happened. */
function Step({
  at,
  atNote,
  title,
  last = false,
  children,
}: {
  at?: string;
  atNote?: string;
  title: string;
  last?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li className="relative pl-9">
      <span
        aria-hidden="true"
        className={`absolute left-0 top-1.5 size-[0.9375rem] rounded-full border-2 ${last ? "border-line-strong bg-paper" : "border-accent bg-surface"}`}
      />
      {at && (
        <p className="ledger text-caption text-muted">
          {atNote ? `${clock(at).slice(0, 5)} UTC, ${atNote}` : `${clock(at)} UTC`}
        </p>
      )}
      <h2 className="font-display text-title font-[380]">{title}</h2>
      <div className="mt-3 text-body">{children}</div>
    </li>
  );
}

function SetAside({ n, kind }: { n: number; kind: React.ReactNode }) {
  if (!n) return null;
  return (
    <li className="flex items-baseline gap-4 px-4 py-2.5">
      <span className="ledger w-8 shrink-0 text-right font-medium">{n}</span>
      <span className="text-muted">{kind}</span>
    </li>
  );
}

function Source({ href, children }: { href: string; children: React.ReactNode }) {
  const out = href.startsWith("http");
  return (
    <p className="mt-3 text-small">
      {out ? (
        <a className="link" href={href} target="_blank" rel="noopener noreferrer">
          {children}
        </a>
      ) : (
        <Link className="link" href={href}>
          {children}
        </Link>
      )}
    </p>
  );
}

/** Rung colours mean one thing only, as on the token pages: kept 95¢ (blue), 90¢ (ochre), or less (red). */
function tone(k: number): string {
  if (k >= KEEP5) return "bg-deep";
  if (k >= STOP_BELOW_KEPT) return "bg-shallow";
  return "bg-dry";
}

/**
 * One token's line as it was dropped: each rung a stored quote, smallest sale first. The bar is one dollar of paper
 * value at full scale (nothing zoomed), filled by what the quote paid back; the tick is the 95¢ line.
 */
function Ladder({ symbol, price: p, rungs, pass, fail }: { symbol: string; price: number; rungs: Sounding[]; pass: number; fail: number }) {
  const over = rungs.some((r) => r.kept > 1);
  return (
    <figure className="mt-6 rounded-card border border-line bg-surface p-4 sm:p-5">
      <figcaption className="text-small text-muted">
        <Untrusted text={symbol} /> in this run, at the CoinGecko price of {price(p)}: every quote it took.
      </figcaption>
      <Reveal>
        <div className="mt-4 grid grid-cols-[4.5rem_1fr_3.75rem] items-center gap-x-3 pb-1 text-caption text-muted sm:grid-cols-[5.5rem_1fr_4.5rem]" aria-hidden="true">
          <span>Sell</span>
          <span className="relative h-4">
            <span className="ledger absolute -translate-x-1/2 text-ink" style={{ left: `${KEEP5 * 100}%` }}>
              95¢
            </span>
          </span>
          <span className="text-right">Paid back</span>
        </div>
        <ol>
          {rungs.map((r, i) => {
            const mark = r.usd === pass ? "Real Depth: the last sale above the line" : r.usd === fail ? "The first below it" : r.kept < STOP_BELOW_KEPT ? `Below ${Math.round(STOP_BELOW_KEPT * 100)}¢: the line comes up` : null;
            return (
              <li key={r.usd} className="grid grid-cols-[4.5rem_1fr_3.75rem] items-center gap-x-3 border-t border-line py-2 sm:grid-cols-[5.5rem_1fr_4.5rem]">
                <span className={`ledger text-small ${r.usd === pass ? "font-medium text-ink" : "text-muted"}`}>{usd(r.usd)}</span>
                <span className="relative h-3 rounded-[3px] bg-sunk" aria-hidden="true">
                  <span
                    className={`rv-bar absolute inset-y-0 left-0 rounded-[3px] ${tone(r.kept)}`}
                    style={{ width: `${Math.min(1, Math.max(0, r.kept)) * 100}%`, "--i": i } as React.CSSProperties}
                  />
                  <span className="absolute -inset-y-1 w-[2px] -translate-x-1/2 bg-ink" style={{ left: `${KEEP5 * 100}%` }} />
                </span>
                <span className="ledger text-right text-small">{r.noRoute ? "no route" : cents(r.kept)}</span>
                {mark && (
                  <span className={`col-span-2 col-start-2 mt-1 text-caption ${r.usd === pass ? "font-medium text-deep" : r.usd === fail ? "text-dry" : "text-muted"}`}>
                    {mark}
                  </span>
                )}
                <span className="sr-only">
                  Selling {usd(r.usd)} {r.noRoute ? "found no route" : `paid back ${usdExact(r.outUsdc)}, ${cents(r.kept)} of every dollar`}.
                </span>
              </li>
            );
          })}
        </ol>
      </Reveal>
      {over && (
        <p className="mt-3 text-caption text-muted">
          Over $1: the price moved a little between CoinGecko&apos;s read and the quote, in the seller&apos;s favour.
        </p>
      )}
    </figure>
  );
}
