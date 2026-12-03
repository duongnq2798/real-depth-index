"use client";

import Link from "next/link";
import { useId } from "react";
import { LADDER_USD } from "@/lib/depth";
import { exploreQuery, LOSS_KEYS, lossLabel, setExplore, takes, useExplore, type LossKey } from "@/lib/explore";
import { usd } from "@/lib/format";
import { ShareRow } from "./share-row";
import { Sounding } from "./sounding";

type Depths = Record<LossKey, number | null>;
export interface ExploreToken extends Depths {
  id: string;
  symbol: string;
}

/**
 * The reader drops the lead themselves: pick the loss you'd accept and a sale size, both from the quoted ladder.
 * The gauge sinks to what one sale of each token raises at that loss; the dots show which of the tokens take a
 * single sale of that size. Every answer is read off the snapshot's own Jupiter quotes: nothing is estimated.
 */
export function Explorer({
  marketCapUsd,
  sums,
  sol,
  tokens,
  site,
}: {
  marketCapUsd: number;
  /** One sale of each token at each loss, summed. */
  sums: Record<LossKey, number>;
  sol: ({ marketCapUsd: number } & Depths) | null;
  /** Index tokens, largest market cap first. */
  tokens: ExploreToken[];
  site: string;
}) {
  const e = useExplore();
  const ids = { loss: useId(), sell: useId(), answer: useId() };
  const L = lossLabel(e.loss);
  const sum = sums[e.loss];
  const ratio = marketCapUsd > 0 ? sum / marketCapUsd : 0;
  const solDepth = sol?.[e.loss] ?? null;
  const n = tokens.filter((t) => takes(t, e)).length;
  const N = tokens.length;
  const step = (LADDER_USD as readonly number[]).indexOf(e.sell);
  const answer = `A single ${usd(e.sell)} sale, losing at most ${L}: ${n === 0 ? "none" : n} of the ${N} tokens take it.`;

  return (
    <div>
      <Sounding
        marketCapUsd={marketCapUsd}
        depthUsd={sum}
        ratio={ratio}
        loss={L}
        sol={sol && solDepth ? { ratio: solDepth / sol.marketCapUsd } : null}
      />

      <div className="mt-5 rounded-card border border-line bg-surface p-4">
        <p className="text-caption font-medium uppercase tracking-[0.08em] text-accent">Sound it yourself</p>

        <fieldset className="mt-3">
          <legend className="text-small text-ink">Lose at most</legend>
          <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-pill border border-line-strong p-1">
            {LOSS_KEYS.map((k) => (
              <label key={k} className="relative">
                <input
                  type="radio"
                  name={ids.loss}
                  value={k}
                  checked={e.loss === k}
                  onChange={() => setExplore({ ...e, loss: k })}
                  className="peer absolute inset-0 cursor-pointer opacity-0"
                />
                <span className="ledger flex h-8 items-center justify-center rounded-pill text-small text-muted peer-checked:bg-ink peer-checked:text-surface peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
                  {lossLabel(k)}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor={ids.sell} className="text-small text-ink">
              Sell in one go
            </label>
            <output htmlFor={ids.sell} className="ledger text-body font-medium text-ink">
              {usd(e.sell)}
            </output>
          </div>
          <input
            id={ids.sell}
            type="range"
            min={0}
            max={LADDER_USD.length - 1}
            step={1}
            value={step < 0 ? 3 : step}
            aria-valuetext={usd(e.sell)}
            onChange={(ev) => setExplore({ ...e, sell: LADDER_USD[Number(ev.target.value)] })}
            className="mt-2 w-full accent-[var(--color-accent)]"
          />
          <div className="ledger flex justify-between text-caption text-muted" aria-hidden="true">
            <span>{usd(LADDER_USD[0])}</span>
            <span>{usd(LADDER_USD[LADDER_USD.length - 1])}</span>
          </div>
        </div>

        <p id={ids.answer} aria-live="polite" className="mt-4 text-body text-ink">
          {answer}
        </p>

        {/* One dot per token, largest market cap first: filled takes the sale, a ring doesn't. */}
        <div className="mt-3 grid grid-cols-10 gap-1.5" aria-hidden="true">
          {tokens.map((t) => {
            const ok = takes(t, e);
            const d = t[e.loss];
            return (
              <Link
                key={t.id}
                href={`/token/${t.id}`}
                tabIndex={-1}
                title={`${t.symbol}: ${d ? `${usd(d)} at most ${L} lost` : `not even ${usd(LADDER_USD[0])} at ${L}`}`}
                className="group flex aspect-square items-center justify-center"
              >
                <span
                  className={`block size-3 rounded-full border-2 transition-colors duration-150 group-hover:scale-125 ${ok ? "border-deep bg-deep" : "border-line-strong bg-transparent"}`}
                />
              </Link>
            );
          })}
        </div>
        <p className="mt-2 text-caption text-muted">
          Each dot is an index token, largest market cap first. Filled: one quoted sale of that size kept at least {100 - Number(L.slice(0, -1))}%.
        </p>

        <ShareRow
          text={`Solana's ${N} largest tokens, one ${usd(e.sell)} sale each, losing at most ${L}: ${n} of ${N} take it. One sale of each raises ${usd(sum)} of ${usd(marketCapUsd)} on paper.`}
          url={`${site}/${exploreQuery(e)}`}
        />
      </div>
    </div>
  );
}
