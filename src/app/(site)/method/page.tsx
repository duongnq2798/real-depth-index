import type { Metadata } from "next";
import Link from "next/link";
import { Untrusted } from "@/components/marks";
import { latest } from "@/lib/data";
import { LOSSES, STOP_BELOW_KEPT } from "@/lib/depth";
import { usd, utc } from "@/lib/format";
import { CANDIDATES, CATEGORY, INDEX_SIZE } from "@/lib/universe";

export const metadata: Metadata = {
  title: "Method and limits",
  description: "How Real Depth is measured, which tokens are in the index and why, and where the measurement stops.",
};

export default function MethodPage() {
  const s = latest();
  const ladder = s.method.ladderUsd;
  const byReason = new Map<string, typeof s.excluded>();
  for (const e of s.excluded) byReason.set(e.reason, [...(byReason.get(e.reason) ?? []), e]);
  const groupsByCount = [...byReason.entries()].sort((a, b) => b[1].length - a[1].length);
  const multichain = s.tokens.filter((t) => t.multichain);

  return (
    <article className="mx-auto max-w-3xl px-4 sm:px-6">
      <p className="ledger pt-6 text-caption uppercase tracking-[0.12em] text-muted">Method · applies to the snapshot of {utc(s.finishedAt)}</p>
      <h1 className="mt-4 font-display text-h1 font-[380] tracking-[-0.015em]">How deep is the water, really?</h1>
      <p className="mt-6 text-lead text-muted">
        Market cap multiplies every token in circulation by the last price. Nobody can sell at that price all at once. Real Depth asks the
        market directly: how large a single sale can it take before the seller loses more than 2, 5 or 10%?
      </p>

      <Section title="Sounding a token">
        <ol className="list-decimal space-y-3 pl-5">
          <li>
            Take the token&apos;s price from CoinGecko (<code className="ledger text-small">{s.method.prices.endpoint}</code>).
          </li>
          <li>
            Ask Jupiter for a live quote to sell that many dollars&apos; worth into USDC, at each size on a 1-2-5 ladder from {usd(ladder[0])} to{" "}
            {usd(ladder[ladder.length - 1])}: <span className="ledger text-small">{ladder.map((v) => usd(v)).join(", ")}</span>.
          </li>
          <li>
            Divide what the quote pays by the dollar value sold. That is the share the sale <em>kept</em>.
          </li>
          <li>Stop climbing once a sale keeps less than {Math.round(STOP_BELOW_KEPT * 100)}%: every threshold has been crossed.</li>
        </ol>
        <p className="mt-4">
          <strong className="font-medium">Real Depth at x%</strong> is the largest quoted sale, before the first one that lost more than x%. At
          2% it keeps {Math.round((1 - LOSSES.d2) * 100)}%, at 5% it keeps {Math.round((1 - LOSSES.d5) * 100)}%, at 10% it keeps{" "}
          {Math.round((1 - LOSSES.d10) * 100)}%. It is a lower bound read off a real quote: nothing is interpolated or modelled, and a lucky larger
          quote after a failed one never counts.
        </p>
        <p className="mt-4">
          <strong className="font-medium">Share of market cap</strong> is Real Depth at 5% divided by CoinGecko market cap. The index headline adds
          up both across the {s.tokens.length} tokens, as if each were sold once, separately.
        </p>
        <p className="mt-4 text-small text-muted">
          Quotes: <code className="ledger">{s.method.quote.endpoint}</code>, {s.method.quote.swapMode}, output USDC, slippage setting{" "}
          {s.method.quote.slippageBps} bps (it changes the minimum accepted, not the quoted amount).
        </p>
      </Section>

      <Section title="What else is recorded">
        <ul className="list-disc space-y-3 pl-5">
          <li>
            <strong className="font-medium">Venues.</strong> For every quote, the Solana venues Jupiter routes the token itself through on the
            first hop, with each one&apos;s share of the amount sold. &ldquo;By Solana venue&rdquo; on the index page splits each token&apos;s Real
            Depth sale by these shares.
          </li>
          <li>
            <strong className="font-medium">Pools.</strong> From CoinGecko&apos;s onchain API, for each mint: the USD held in its pools (both sides),
            24-hour volume, its largest pool and the pool price, via{" "}
            <code className="ledger text-small [overflow-wrap:anywhere]">{s.method.onchain?.endpoints[0] ?? "/onchain/networks/solana/tokens/multi/{mints}?include=top_pools"}</code>;
            holders, the top-10 share and GeckoTerminal&apos;s score via{" "}
            <code className="ledger text-small [overflow-wrap:anywhere]">{s.method.onchain?.endpoints[1] ?? "/onchain/networks/solana/tokens/{mint}/info"}</code>.
            &ldquo;Usable&rdquo; is Real Depth at 5% divided by the pool total: reported liquidity against what one sale can use.
          </li>
          <li>
            <strong className="font-medium">Every six hours.</strong> A scheduled job sounds the index at 00:30, 06:30, 12:30 and 18:30 UTC (a run can start a few minutes late; the time of every sounding is on the page and in its file). The
            change columns compare with the snapshot before; each day&apos;s note compares that day&apos;s last snapshot with the previous
            day&apos;s.
          </li>
        </ul>
      </Section>

      <Section title="Which tokens">
        <p>
          Start from CoinGecko&apos;s <code className="ledger text-small">{CATEGORY}</code> category, the {CANDIDATES} largest by market cap. Keep
          coins whose <strong className="font-medium">primary platform is Solana</strong>, then leave out the kinds whose Solana depth
          doesn&apos;t measure market risk. The {INDEX_SIZE} largest that remain are the index. SOL is shown as the yardstick, outside the
          ranking.
        </p>
        <p className="mt-4">
          In this snapshot, {s.excluded.length} coins larger than the smallest index member were left out:
        </p>
        <div className="mt-4 space-y-2">
          {groupsByCount.map(([reason, list]) => (
            <details key={reason} className="rounded-card border border-line bg-surface px-4 py-3">
              <summary className="cursor-pointer text-small">
                <span className="ledger mr-2 text-muted">{list.length}</span>
                {reason}
              </summary>
              <ul className="mt-3 grid gap-x-6 gap-y-1 text-caption sm:grid-cols-2">
                {list.map((e) => (
                  <li key={e.id} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate">
                      <span className="ledger font-medium">
                        <Untrusted text={e.symbol} max={12} />
                      </span>{" "}
                      <span className="text-muted">
                        <Untrusted text={e.name} max={28} />
                      </span>
                    </span>
                    <span className="ledger shrink-0 text-muted">{usd(e.marketCapUsd)}</span>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </Section>

      <Section title="Where the measurement stops">
        <ul className="list-disc space-y-3 pl-5">
          <li>
            <strong className="font-medium">Solana only.</strong> {multichain.length} index tokens also live on other chains (
            {multichain.map((t, i) => (
              <span key={t.id}>
                {i > 0 && ", "}
                <span className="ledger">
                  <Untrusted text={t.symbol} max={12} />
                </span>
              </span>
            ))}
            ). Buyers there, and on centralised exchanges, are not counted.
          </li>
          <li>
            <strong className="font-medium">One sale, right now.</strong> A seller who splits a sale over hours or days may get more. Real Depth is
            what the market takes at once.
          </li>
          <li>
            <strong className="font-medium">Price and quote are minutes apart.</strong> Prices are read when the snapshot starts; quotes follow
            over about a minute. A sale can show slightly over 100% when the price moved in between.
          </li>
          <li>
            <strong className="font-medium">A quote is not a trade.</strong> Jupiter quotes are executable at that moment; nobody here sold
            anything.
          </li>
          <li>
            <strong className="font-medium">The ladder has steps.</strong> Real Depth $200k means a $200k sale kept enough and the next rung, $500k,
            did not. The truth lies somewhere in between; we show the rung that was proven.
          </li>
          <li>
            <strong className="font-medium">Not advice.</strong> This measures market depth. It says nothing about whether to buy, hold or sell.
          </li>
        </ul>
      </Section>

      <Section title="The audit trail">
        <p>
          Every snapshot is written by a scheduled job into a dated JSON file with every quote it took: size, tokens sold, USDC paid, venues on
          the route and the time. The files are public and versioned; this page and every number on the site are built from them.{" "}
          <Link href="/data" className="link">
            Download them
          </Link>
          .
        </p>
        <p className="mt-4 text-small text-muted">
          This snapshot made {s.calls.coingecko} CoinGecko API calls and {s.calls.jupiter} Jupiter quotes, from {utc(s.startedAt)} to{" "}
          {utc(s.finishedAt)}.
        </p>
      </Section>
    </article>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="font-display text-h2 font-[380]">{title}</h2>
      <div className="mt-4 text-body">{children}</div>
    </section>
  );
}
