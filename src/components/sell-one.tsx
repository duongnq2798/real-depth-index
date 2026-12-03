"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { LADDER_USD } from "@/lib/depth";
import { usd, usdExact } from "@/lib/format";
import { DollarBar } from "./dollar-bar";

export interface SellToken {
  id: string;
  symbol: string;
  name: string;
  marketCapUsd: number;
  /** Real Depth at 5%. */
  d5: number | null;
  benchmark?: boolean;
  /** The stored Jupiter quotes, smallest sale first. */
  quotes: Array<{ usd: number; outUsdc: number; kept: number; noRoute?: boolean }>;
}

/** Cents per dollar, uncapped: a quote can come in a little above the CoinGecko price. */
const perDollar = (k: number) => `${(k * 100).toFixed(1)}¢`;

const selectCls =
  "cursor-pointer appearance-none [field-sizing:content] rounded-none border-b-2 border-accent bg-transparent pr-6 text-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent";

/** A small chevron for the inline choices, which drop the browser's own arrow. */
function Chevron() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-accent">
      <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Your own sale: pick a token and an amount, and read back the stored Jupiter quote for exactly that sale. Nothing
 * is estimated: an amount the sounding never reached says so, with the last quote it did take.
 */
export function SellOne({ tokens, initial }: { tokens: SellToken[]; initial: string }) {
  const ids = { token: useId(), amount: useId(), head: useId() };
  const [id, setId] = useState(initial);
  const [amount, setAmount] = useState(20_000);
  const t = tokens.find((x) => x.id === id) ?? tokens[0];
  const q = t.quotes.find((x) => x.usd === amount);
  const last = t.quotes.at(-1);

  let answer: React.ReactNode;
  let kept: number | null = null;
  if (q && !q.noRoute) {
    kept = q.kept;
    const ok = q.kept >= 0.95;
    answer = (
      <>
        <p className="ledger mt-5 text-[clamp(2rem,1.6rem+1.8vw,3rem)] font-medium leading-none text-ink">
          {usdExact(q.outUsdc)} <span className="text-title font-normal text-muted">back</span>
        </p>
        <p className="mt-3 text-body text-muted">
          That is <span className="ledger text-ink">{perDollar(q.kept)}</span> of every dollar
          {q.kept > 1 ? ": the quote came in a touch above the CoinGecko price." : q.kept >= 0.995 ? ", next to nothing lost." : `, ${usdExact(q.usd - q.outUsdc)} short of what it is worth at the CoinGecko price.`}
        </p>
        <p className={`mt-3 text-small font-medium ${ok ? "text-deep" : "text-dry"}`}>
          <span aria-hidden="true">{ok ? "✓ " : "✗ "}</span>
          {ok ? "Above the 95¢ line." : "Below the 95¢ line: too big a sale for this market right now."}
        </p>
      </>
    );
  } else if (q?.noRoute) {
    answer = (
      <p className="mt-5 font-display text-title text-dry">No route: Jupiter found no way to sell {usd(amount)} of it at all.</p>
    );
  } else {
    answer = (
      <>
        <p className="mt-5 font-display text-title leading-snug text-ink">Not quoted: the sounding stopped before {usd(amount)}.</p>
        {last && (
          <p className="mt-3 text-body text-muted">
            It stops after the first sale that keeps less than 90¢. Here that was {usd(last.usd)}, which{" "}
            {last.noRoute ? "found no route at all" : `got back ${usdExact(last.outUsdc)}, ${perDollar(last.kept)} per $1`}. A bigger sale gets less.
          </p>
        )}
      </>
    );
  }

  return (
    <section aria-labelledby={ids.head} className="mt-16">
      <div className="rounded-card border border-line-strong bg-surface p-5 sm:p-8">
        <h2 id={ids.head} className="text-caption font-medium uppercase tracking-[0.08em] text-accent">
          Your turn: sell one token
        </h2>
        <div className="mt-4 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div>
            <p className="font-display text-title font-[380] leading-relaxed sm:text-h2 sm:leading-snug">
              Sell{" "}
              <span className="relative inline-block">
                <label htmlFor={ids.amount} className="sr-only">
                  Amount to sell
                </label>
                <select id={ids.amount} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className={`ledger ${selectCls}`}>
                  {LADDER_USD.map((v) => (
                    <option key={v} value={v}>
                      {usd(v)}
                    </option>
                  ))}
                </select>
                <Chevron />
              </span>{" "}
              of{" "}
              <span className="relative inline-block max-w-full">
                <label htmlFor={ids.token} className="sr-only">
                  Token
                </label>
                <select id={ids.token} value={t.id} onChange={(e) => setId(e.target.value)} className={`max-w-full ${selectCls}`}>
                  {tokens.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.symbol.length > 14 ? `${x.symbol.slice(0, 13)}…` : x.symbol}
                    </option>
                  ))}
                </select>
                <Chevron />
              </span>{" "}
              right now?
            </p>
            {/* Only the answer is announced, not the choices. */}
            <div aria-live="polite" aria-atomic="true" data-answer="">
              {answer}
            </div>
          </div>

          <div>
            {kept !== null && <DollarBar kept={kept} i={0} live />}
            <p className="mt-6 text-caption uppercase tracking-[0.08em] text-muted">
              {t.symbol.length > 12 ? `${t.symbol.slice(0, 11)}…` : t.symbol}&apos;s quotes, smallest sale first
            </p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {LADDER_USD.map((v) => {
                const x = t.quotes.find((y) => y.usd === v);
                const tone = !x ? "border-dashed border-line-strong text-muted" : x.noRoute || x.kept < 0.95 ? "border-shallow text-shallow" : "border-deep text-deep";
                return (
                  <li key={v}>
                    <button
                      type="button"
                      onClick={() => setAmount(v)}
                      aria-pressed={v === amount}
                      title={x ? (x.noRoute ? `${usd(v)}: no route` : `${usd(v)} → ${usdExact(x.outUsdc)}, ${perDollar(x.kept)} per $1`) : `${usd(v)}: not quoted`}
                      className={`ledger rounded-pill border px-2.5 py-1 text-caption ${tone} ${v === amount ? "bg-ink !text-surface !border-ink" : "hover:bg-sunk"}`}
                    >
                      {usd(v)}
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-caption text-muted">
              Blue: kept 95¢ or more. Amber: less. Dashed: never quoted, the sounding had stopped.{" "}
              {t.d5 ? `Its Real Depth is ${usd(t.d5)}: the last blue one before the first amber.` : "Not even $1,000 kept 95¢."}{" "}
              <Link href={`/token/${t.id}`} className="link">
                Every quote, with its route
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
