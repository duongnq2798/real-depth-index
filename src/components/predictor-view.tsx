import { slotLabel } from "@/lib/format";
import { in100, type PredictorRun, type Score } from "@/lib/predictors";
import { Term } from "./term";

/**
 * "Which number tells you the depth?": for each CoinGecko number, how often it picks the deeper token of a pair.
 * Dot = newest sounding; the pale segment = lowest to highest across every stored sounding with onchain facts.
 */
export function PredictorView({ run }: { run: PredictorRun }) {
  const best = run.now[0];
  const cap = run.now.find((s) => s.key === "mcap");
  if (!best || !cap) return null;
  const pairs = Math.max(...run.now.map((s) => s.pairs));
  return (
    <section aria-labelledby="which-h" className="mt-16">
      <div className="grid gap-x-10 gap-y-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <div>
          <h2 id="which-h" className="font-display text-h2 font-[380]">
            Which number tells you the depth?
          </h2>
          <p className="mt-4 text-body text-muted">
            Pick any two of the {run.tokens} tokens. Which one can take the bigger sale and still keep 95¢ of every dollar? Guess by{" "}
            <Term k="market cap" /> and you are right <strong className="ledger text-ink">{in100(cap.share)}</strong> times in 100. A coin toss is
            right 50 times.
            {best.key !== "mcap" && (
              <>
                {" "}
                Guess by {best.guess} and you are right <strong className="ledger text-ink">{in100(best.share)}</strong> times.
              </>
            )}
          </p>
          {best.key === "reserve" && (
            <p className="mt-3 text-small text-muted">
              Market cap counts every coin at today&apos;s price. The pools are where a seller actually meets buyers, so they put tokens in the right
              order. They still overstate the size: one sale uses only a sliver of them (see{" "}
              <a href="#liq-h" className="link">
                reported liquidity, usable liquidity
              </a>
              ).
            </p>
          )}
        </div>
        <figure className="rounded-card border border-line bg-surface p-4 sm:p-5">
          <figcaption className="text-caption text-muted">
            Right guesses in 100 pairs · dot: {slotLabel(run.newestSlot)} · pale line: lowest to highest across {run.count} soundings
          </figcaption>
          <ol className="mt-4 space-y-4">
            {run.now.map((s) => (
              <Row key={s.key} s={s} range={run.range[s.key]} paper={s.key === "mcap"} />
            ))}
          </ol>
          <Axis />
        </figure>
      </div>
      <p className="mt-4 max-w-[80ch] text-caption text-muted">
        How it is counted: every pair of index tokens whose Real Depth at 5% differs ({pairs.toLocaleString("en-US")} pairs now); the guess is that
        the token with the larger number takes the larger sale (for the 10 largest wallets, the smaller share). Pairs where the number is equal or
        missing are left out. A token that couldn&apos;t take $1,000 counts below every token that could. Numbers from CoinGecko <span className="ledger">/coins/markets</span> (market cap) and onchain token data (the rest:{" "}
        <span className="ledger">tokens/multi</span> and <span className="ledger">tokens/{"{mint}"}/info</span>), depth from the stored Jupiter quotes; the counting is ours. Money in
        pools beat market cap in {run.poolBeatsCap} of {run.count} soundings since {slotLabel(run.firstSlot)}.
      </p>
    </section>
  );
}

function Row({ s, range, paper }: { s: Score; range: { low: number; high: number } | undefined; paper: boolean }) {
  const lo = range ? in100(range.low) : null;
  const hi = range ? in100(range.high) : null;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_3.5rem] items-center gap-x-3 gap-y-1 sm:grid-cols-[13rem_minmax(0,1fr)_4rem]">
      <span className="col-span-2 text-small text-ink sm:col-span-1">
        {s.label}
        <span className="ledger block text-caption text-muted">{s.source}</span>
      </span>
      <span className="relative h-6" aria-hidden="true">
        <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
        <span className="absolute inset-y-0 left-1/2 border-l border-dashed border-line-strong" />
        {lo !== null && hi !== null && (
          <span className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-water-3" style={{ left: `${lo}%`, width: `max(0.375rem, ${hi - lo}%)` }} />
        )}
        <span
          className={`absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface ${paper ? "bg-paper-mark" : "bg-deep"}`}
          style={{ left: `${in100(s.share)}%` }}
        />
      </span>
      <span className="ledger text-right text-small text-ink">{in100(s.share)}</span>
      <span className="sr-only">
        {s.label}: right {in100(s.share)} times in 100 ({s.right} of {s.pairs} pairs)
        {lo !== null && hi !== null ? `; between ${lo} and ${hi} across the stored soundings.` : "."}
      </span>
    </li>
  );
}

function Axis() {
  return (
    <div className="mt-2 grid grid-cols-[minmax(0,1fr)_3.5rem] gap-x-3 sm:grid-cols-[13rem_minmax(0,1fr)_4rem]" aria-hidden="true">
      <span className="hidden sm:block" />
      <span className="ledger relative h-4 text-caption text-muted">
        <span className="absolute left-0">0</span>
        <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">50 · coin toss</span>
        <span className="absolute right-0">100</span>
      </span>
      <span />
    </div>
  );
}

