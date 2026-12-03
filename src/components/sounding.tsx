import { oneIn, pct, usd } from "@/lib/format";

/** Decades shown on the gauge, from the surface (100% of market cap) down to 0.003%. */
const DECADES = 4.5;
const TICKS = [1, 0.1, 0.01, 0.001, 0.0001];

/** Timeline of the drop, in ms. Shared by the CSS (via custom properties) and the tick timing below. */
const START = 350;
const DROP = 1500;

/** Depth on the gauge: 0 at the surface, 1 at the bottom. Log scale, so every decade gets the same room. */
export const gaugePos = (ratio: number) => (ratio > 0 ? Math.max(0, Math.min(1, Math.log10(1 / ratio) / DECADES)) : 1);

/** When the falling lead passes depth p (it decelerates like ease-out-quint, so later depths take longer). */
const passAt = (p: number, end: number) => START + DROP * (1 - Math.pow(1 - Math.min(1, p / end), 1 / 5));

/**
 * The sounding: the index's market cap is the surface; the lead drops to the share of it that one sale of
 * each token can actually take. Depth marks light up as the lead passes them. Everything here is the
 * snapshot's own numbers; the motion only plays the measurement once.
 */
export function Sounding({
  marketCapUsd,
  depth5Usd,
  ratio,
  sol,
}: {
  marketCapUsd: number;
  depth5Usd: number;
  ratio: number;
  sol: { ratio: number; depth5Usd: number } | null;
}) {
  const p = gaugePos(ratio);
  const ps = sol ? gaugePos(sol.ratio) : null;
  const land = START + DROP;
  // Water bands, as on the depth chart: open water above 0.1%, then bluer below each contour.
  const bands = [
    { from: gaugePos(1e-3), to: gaugePos(1e-4), color: "var(--color-water-1)" },
    { from: gaugePos(1e-4), to: 1, color: "var(--color-water-2)" },
  ];
  return (
    <figure
      className="sounding"
      style={{ "--p": p, "--start": `${START}ms`, "--drop": `${DROP}ms`, "--land": `${land}ms` } as React.CSSProperties}
      role="img"
      aria-label={`The sounding: ${usd(marketCapUsd)} of market cap on paper; one sale of each token, losing at most 5%, reaches ${usd(depth5Usd)}, ${pct(ratio)} of it.${sol ? ` SOL alone reaches ${pct(sol.ratio)}.` : ""}`}
    >
      <div aria-hidden="true">
        <div className="flex items-baseline justify-between gap-3 pb-2">
          <span className="text-caption uppercase tracking-[0.1em] text-muted">On paper</span>
          <span className="ledger text-small text-ink">{usd(marketCapUsd)}</span>
        </div>
        <div className="relative h-[15.5rem] overflow-hidden rounded-b-card border-x border-b border-line bg-surface lg:h-[24rem]">
          {bands.map((b) => (
            <div key={b.from} className="absolute inset-x-0" style={{ top: `${b.from * 100}%`, height: `${(b.to - b.from) * 100}%`, background: b.color }} />
          ))}
          {/* The surface: market cap, 100%. */}
          <div className="absolute inset-x-0 top-0 h-[2px] bg-ink" />
          <span className="sounding-ripple absolute left-[34%] top-0 h-6 w-16 -translate-x-1/2 -translate-y-1/2 rounded-[50%] border border-ink" />
          {TICKS.slice(1).map((t) => {
            const at = gaugePos(t);
            return (
              <div
                key={t}
                className="sounding-tick absolute inset-x-0 flex items-center"
                style={{ top: `${at * 100}%`, "--pass": `${passAt(at, p)}ms` } as React.CSSProperties}
                data-passed={at <= p ? "" : undefined}
              >
                <span className="ledger w-[30%] -translate-y-1/2 pr-2 text-right text-caption text-muted">{pct(t)}</span>
                <span className="h-px flex-1 -translate-y-1/2 border-t border-dashed border-line-strong/60" />
              </div>
            );
          })}
          {/* The line pays out from the surface to the lead. */}
          <div className="sounding-line absolute left-[34%] top-0 h-full w-[1.5px] origin-top bg-ink" style={{ transform: `scaleY(${p})` }} />
          {ps !== null && sol && (
            <div className="sounding-sol absolute inset-x-0 flex items-center" style={{ top: `${ps * 100}%` }}>
              <span className="ledger w-[30%] -translate-y-1/2 pr-2 text-right text-caption font-medium text-ink">SOL {pct(sol.ratio)}</span>
              <span className="h-[2px] w-3 -translate-x-[3px] -translate-y-1/2 bg-ink" />
            </div>
          )}
          <div className="sounding-drop absolute inset-0">
            <svg
              width="18"
              height="18"
              viewBox="0 0 18 18"
              className="absolute left-[34%] -translate-x-1/2 -translate-y-[3px]"
              style={{ top: `${p * 100}%` }}
            >
              <path d="M5 1h8l-1.5 15h-5z" fill="var(--color-accent)" />
              <path d="M9 1V0" stroke="var(--color-ink)" />
            </svg>
          </div>
          <div className="sounding-label absolute left-[34%] right-2 pl-5" style={{ top: `${p * 100}%` }}>
            <div className="-translate-y-1/2">
              <p className="ledger text-title font-medium leading-none text-deep">{usd(depth5Usd)}</p>
              <p className="mt-1 text-caption leading-snug text-muted">
                one sale each, at most 5% lost · {pct(ratio)} · $1 in ${oneIn(ratio)}
              </p>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-2 text-caption text-muted">
        The sounding: market cap is the surface; the lead stops where one quoted sale of each token stops. Log scale, one line per decade; the water turns bluer below 0.1% and 0.01%, as on the depth chart.
      </figcaption>
    </figure>
  );
}
