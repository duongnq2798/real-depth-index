import Link from "next/link";
import { change, pct, slotLabel, usd } from "@/lib/format";
import type { Week, WeekToken } from "@/lib/week";
import { BIG_STEP } from "@/lib/week";

/**
 * Every stored sounding as one run: paper value (CoinGecko market cap) against Real Depth at 5% (stored Jupiter quotes),
 * both as an index (first sounding = 100), plus the tokens whose depth kept changing and those whose depth never moved.
 */
export function WeekView({ w }: { w: Week }) {
  const steps = w.count - 1;
  return (
    <section aria-labelledby="week-h" className="mt-16">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <h2 id="week-h" className="font-display text-h2 font-[380]">
          {/* The claim is made only when the stored numbers show it. */}
          {w.depth.medianStep > w.mcap.medianStep * 1.5 ? `${w.count} soundings: paper is smooth, depth flickers` : `${w.count} soundings in a row`}
        </h2>
        <p className="max-w-[52ch] text-small text-muted">
          From {slotLabel(w.firstSlot)} to {slotLabel(w.lastSlot)}, every six hours. The 50 follow CoinGecko&apos;s ranks, so a few change; {w.tracked}{" "}
          were sounded every time.
        </p>
      </div>

      <div className="mt-5 grid gap-6 rounded-card border border-line bg-surface p-4 sm:p-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div>
          <WeekChart w={w} />
        </div>
        <div className="space-y-4 text-body">
          <p>
            Market cap went from <span className="ledger">{usd(w.mcap.first)}</span> to <span className="ledger">{usd(w.mcap.last)}</span> (
            <span className="ledger">{change(w.mcap.last / w.mcap.first)}</span>). One sale of each at 5% went from{" "}
            <span className="ledger">{usd(w.depth.first)}</span> to <span className="ledger">{usd(w.depth.last)}</span> (
            <span className="ledger">{change(w.depth.last / w.depth.first)}</span>).
          </p>
          <p>
            The road there differs. From one sounding to the next, real depth moved a median <strong className="ledger">{pct(w.depth.medianStep)}</strong>, and{" "}
            {pct(BIG_STEP)} or more <strong className="ledger">{times(w.depth.bigSteps)}</strong> in {steps}. Market cap moved a median{" "}
            <span className="ledger">{pct(w.mcap.medianStep)}</span>, and {pct(BIG_STEP)} or more {times(w.mcap.bigSteps)}.
          </p>
          <p className="text-small text-muted">
            Lowest depth: <span className="ledger">{usd(w.depth.low.usd)}</span> at {slotLabel(w.depth.low.slot)}. Highest:{" "}
            <span className="ledger">{usd(w.depth.high.usd)}</span> at {slotLabel(w.depth.high.slot)}. A price screen never shows that swing.
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <TokenList
          title="Depth that comes and goes"
          lead={`Whose Real Depth at 5% changed most often across the ${steps} re-soundings.`}
          rows={w.flicker}
          detail={(t) => (
            <>
              changed <span className="ledger">{t.changes}</span> of {steps} times · {range(t)}
            </>
          )}
        />
        <TokenList
          title="Depth you could count on"
          lead={`${w.steadyCount} of ${w.tracked} kept the same depth at every sounding. The deepest:`}
          rows={w.steady}
          detail={(t) => (
            <>
              <span className="ledger">{usd(t.now)}</span> every time
            </>
          )}
        />
      </div>
      {w.dryAll.length > 0 && (
        <p className="mt-4 text-small text-muted">
          {w.dryAll.length} couldn&apos;t take a $1,000 sale at 5% in any of the {w.count} soundings:{" "}
          {w.dryAll.map((t, i) => (
            <span key={t.id}>
              {i > 0 && ", "}
              <Link href={`/token/${t.id}`} className="link">
                {t.symbol}
              </Link>
            </span>
          ))}
          .
        </p>
      )}
      <p className="mt-2 text-caption text-muted">
        &quot;None&quot; = couldn&apos;t take a $1,000 sale at 5% that time. Depth is read in ladder rungs ($1k, $2k, $5k…), so a change means a different rung.
      </p>
    </section>
  );
}

const times = (n: number) => (n === 0 ? "never" : n === 1 ? "once" : `${n} times`);

function range(t: WeekToken) {
  const lo = t.low === null ? "none" : usd(t.low);
  return (
    <>
      <span className="ledger">{lo}</span> to <span className="ledger">{usd(t.high)}</span>
    </>
  );
}

function TokenList({ title, lead, rows, detail }: { title: string; lead: string; rows: WeekToken[]; detail: (t: WeekToken) => React.ReactNode }) {
  return (
    <div className="rounded-card border border-line bg-surface p-4 sm:p-5">
      <h3 className="text-title font-medium">{title}</h3>
      <p className="mt-1 text-small text-muted">{lead}</p>
      <ol className="mt-3 divide-y divide-line">
        {rows.map((t) => (
          <li key={t.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 text-small">
            <Link href={`/token/${t.id}`} className="link font-medium">
              {t.symbol}
            </Link>
            <span className="text-muted">{detail(t)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Two indexed lines on real time (soundings are six hours apart, the first gap is longer). Text stays in HTML. */
function WeekChart({ w }: { w: Week }) {
  const t = w.series.map((p) => Date.parse(`${p.slot}:00:00Z`));
  const t0 = t[0];
  const span = t.at(-1)! - t0 || 1;
  const all = w.series.flatMap((p) => [p.mcap, p.depth]);
  const lo = Math.min(...all, 100) - 4;
  const hi = Math.max(...all, 100) + 4;
  const x = (i: number) => ((t[i] - t0) / span) * 100;
  const y = (v: number) => (1 - (v - lo) / (hi - lo)) * 100;
  const path = (k: "mcap" | "depth") => w.series.map((p, i) => `${i ? "L" : "M"} ${x(i).toFixed(2)} ${y(p[k]).toFixed(2)}`).join(" ");
  const last = w.series.at(-1)!;
  const label = `Index, first sounding = 100. Market cap ends at ${last.mcap.toFixed(0)}, Real Depth at 5% at ${last.depth.toFixed(0)}, after ${w.count} soundings.`;
  return (
    <figure role="img" aria-label={label}>
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-small" aria-hidden="true">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-0.5 w-6 bg-paper-mark" />
          Market cap (CoinGecko) <span className="ledger text-muted">{change(w.mcap.last / w.mcap.first)}</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-1 w-6 bg-deep" />
          Real Depth at 5% (stored quotes) <span className="ledger text-muted">{change(w.depth.last / w.depth.first)}</span>
        </span>
      </div>
      <div className="relative mx-1 mt-3 h-48 sm:h-56" aria-hidden="true">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          <line x1={0} x2={100} y1={y(100)} y2={y(100)} stroke="var(--color-line-strong)" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
          <path d={path("mcap")} fill="none" stroke="var(--color-paper-mark)" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          <path d={path("depth")} fill="none" stroke="var(--color-deep)" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {w.series.map((p, i) => (
          <span
            key={p.slot}
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-deep ${i === w.series.length - 1 ? "h-2.5 w-2.5" : "h-1.5 w-1.5"}`}
            style={{ left: `${x(i)}%`, top: `${y(p.depth)}%` }}
          />
        ))}
        <span className="ledger absolute -translate-y-1/2 text-caption text-muted" style={{ left: 0, top: `${y(100)}%`, marginTop: "-0.7rem" }}>
          100 = first sounding
        </span>
      </div>
      <figcaption className="ledger mt-2 flex justify-between gap-3 text-caption text-muted">
        <span>{slotLabel(w.firstSlot)}</span>
        <span className="text-right">{slotLabel(w.lastSlot)}</span>
      </figcaption>
    </figure>
  );
}
