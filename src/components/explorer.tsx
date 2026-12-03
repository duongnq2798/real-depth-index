"use client";

import Link from "next/link";
import { useId } from "react";
import { LADDER_USD, LOSSES } from "@/lib/depth";
import { exploreQuery, LOSS_KEYS, lossLabel, setExplore, takes, useExplore, type LossKey } from "@/lib/explore";
import { usd } from "@/lib/format";
import { ShareRow } from "./share-row";
import { Sounding } from "./sounding";

type Depths = Record<LossKey, number | null>;
export interface ExploreToken extends Depths {
  id: string;
  symbol: string;
}

/** The hero gauge, following the reader's chosen loss: one sale of each token at that loss, against market cap. */
export function LiveSounding({
  marketCapUsd,
  sums,
  sol,
}: {
  marketCapUsd: number;
  /** One sale of each token at each loss, summed. */
  sums: Record<LossKey, number>;
  sol: ({ marketCapUsd: number } & Depths) | null;
}) {
  const e = useExplore();
  const sum = sums[e.loss];
  const solDepth = sol?.[e.loss] ?? null;
  return (
    <Sounding
      marketCapUsd={marketCapUsd}
      depthUsd={sum}
      ratio={marketCapUsd > 0 ? sum / marketCapUsd : 0}
      loss={lossLabel(e.loss)}
      sol={sol && solDepth ? { ratio: solDepth / sol.marketCapUsd } : null}
    />
  );
}

/**
 * The reader drops the lead themselves: pick the loss you'd accept and a sale size, both from the quoted ladder.
 * The gauge above sinks to what one sale of each token raises at that loss; the dots show which tokens take a
 * single sale of that size. Every answer is read off the snapshot's own Jupiter quotes: nothing is estimated.
 */
export function SoundItYourself({
  marketCapUsd,
  sums,
  tokens,
  site,
}: {
  marketCapUsd: number;
  sums: Record<LossKey, number>;
  /** Index tokens, largest market cap first. */
  tokens: ExploreToken[];
  site: string;
}) {
  const e = useExplore();
  const ids = { loss: useId(), sell: useId(), head: useId() };
  const L = lossLabel(e.loss);
  const kept = `${Math.round((1 - LOSSES[e.loss]) * 100)}%`;
  const n = tokens.filter((t) => takes(t, e)).length;
  const N = tokens.length;
  const step = (LADDER_USD as readonly number[]).indexOf(e.sell);

  return (
    <section aria-labelledby={ids.head} className="mt-10 rounded-card border border-line bg-surface p-4 sm:p-6">
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[17rem_minmax(0,1fr)_minmax(0,15rem)] lg:items-start">
        {/* Controls */}
        <div>
          <h2 id={ids.head} className="text-caption font-medium uppercase tracking-[0.08em] text-accent">
            Sound it yourself
          </h2>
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
        </div>

        {/* The answer */}
        <div className="lg:border-l lg:border-line lg:pl-10">
          <p aria-live="polite" className="font-display text-title font-[380] leading-snug text-ink sm:text-h2">
            A single <span className="ledger">{usd(e.sell)}</span> sale, losing at most {L}:{" "}
            <span className="text-deep">{n === 0 ? "none" : n}</span> of the {N} tokens take it.
          </p>
          <p className="mt-3 max-w-[52ch] text-small text-muted">
            One sale of each at {L} raises <span className="ledger text-ink">{usd(sums[e.loss])}</span>: the lead on the gauge. Read straight
            off the stored Jupiter quotes; nothing between the rungs is estimated.
          </p>
          <ShareRow
            text={`Solana's ${N} largest tokens, one ${usd(e.sell)} sale each, losing at most ${L}: ${n} of ${N} take it. One sale of each raises ${usd(sums[e.loss])} of ${usd(marketCapUsd)} on paper.`}
            url={`${site}/${exploreQuery(e)}`}
          />
        </div>

        {/* One dot per token, largest market cap first: filled takes the sale, a ring doesn't. */}
        <div>
          <div className="grid grid-cols-10 gap-1" aria-hidden="true">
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
            One dot per index token, largest market cap first. Filled: a single {usd(e.sell)} sale kept at least {kept}.
          </p>
        </div>
      </div>
    </section>
  );
}
