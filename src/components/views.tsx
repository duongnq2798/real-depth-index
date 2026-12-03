import Link from "next/link";
import { band, CONTOURS } from "@/lib/depth";
import { change, pct, slotLabel, usd } from "@/lib/format";
import type { SnapshotIndexEntry } from "@/lib/types";
import type { LiquidityView, Movers, SectorRow, VenueView } from "@/lib/views";
import { Arrow, BAND_COLOR, BandGlyph, Untrusted } from "./marks";

/* ------------------------------------------------------------------ sectors */

const SHARE_MIN = 1e-5;
const SHARE_MAX = 1e-2;
const sharePos = (r: number | null) =>
  r && r > 0 ? Math.max(0, Math.min(1, (Math.log10(r) - Math.log10(SHARE_MIN)) / (Math.log10(SHARE_MAX) - Math.log10(SHARE_MIN)))) : 0;

/** Each sector: market cap, Real Depth at 5%, and the share of one against the other on the depth-contour scale. */
export function SectorTable({ rows }: { rows: SectorRow[] }) {
  return (
    <div>
      <div className="hidden grid-cols-[minmax(9rem,1.2fr)_4rem_6rem_6rem_minmax(10rem,2fr)] gap-x-4 border-b border-line-strong pb-2 text-caption text-muted md:grid">
        <span>Sector</span>
        <span className="text-right">Tokens</span>
        <span className="text-right">Market cap</span>
        <span className="text-right">Real Depth 5%</span>
        <span>Share of market cap (log scale)</span>
      </div>
      <ul className="divide-y divide-line">
        {rows.map((r, i) => {
          const b = band(r.ratio5, r.depth5Usd || null);
          return (
            <li
              key={r.sector}
              className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 py-3 md:grid-cols-[minmax(9rem,1.2fr)_4rem_6rem_6rem_minmax(10rem,2fr)]"
            >
              <span className="text-body font-medium">{r.sector}</span>
              <span className="ledger text-right text-small text-muted md:text-ink">
                <span className="md:hidden">{r.tokens} tokens · </span>
                <span className="hidden md:inline">{r.tokens}</span>
                <span className="md:hidden">
                  {usd(r.depth5Usd)} of {usd(r.marketCapUsd)}
                </span>
              </span>
              <span className="ledger hidden text-right text-small md:block">{usd(r.marketCapUsd)}</span>
              <span className="ledger hidden text-right text-small md:block">{usd(r.depth5Usd)}</span>
              <span className="col-span-2 flex items-center gap-3 md:col-span-1">
                <span className="relative h-3 flex-1 rounded-sm bg-sunk" aria-hidden="true">
                  {CONTOURS.slice(1).map((c) => (
                    <span key={c} className="absolute inset-y-0 w-px bg-line-strong/70" style={{ left: `${sharePos(c) * 100}%` }} />
                  ))}
                  <span className="rv-bar absolute inset-y-0.5 left-0 rounded-sm" style={{ "--i": i, width: `${sharePos(r.ratio5) * 100}%`, background: BAND_COLOR[b], opacity: 0.85 } as React.CSSProperties} />
                </span>
                <span className="ledger inline-flex w-[5.5rem] items-center justify-end gap-1.5 text-small" style={{ color: BAND_COLOR[b] }}>
                  <BandGlyph band={b} />
                  {r.depth5Usd ? pct(r.ratio5) : "dry"}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-caption text-muted">
        Bar: Real Depth at 5% ÷ market cap, from {pct(SHARE_MIN)} to {pct(SHARE_MAX)} on a log scale. Ticks at {pct(CONTOURS[2])} and{" "}
        {pct(CONTOURS[1])}, the band edges.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------- venues */

export function VenueBars({ view, top = 8 }: { view: VenueView; top?: number }) {
  const shown = view.rows.slice(0, top);
  const rest = view.rows.slice(top);
  const restUsd = rest.reduce((a, r) => a + r.depth5Usd, 0);
  const max = Math.max(1, ...shown.map((r) => r.depth5Usd));
  return (
    <div>
      <ul className="space-y-2.5">
        {shown.map((r, i) => (
          <li key={r.label} className="grid grid-cols-[minmax(7rem,9rem)_1fr_4.5rem] items-center gap-3">
            <span className="ledger truncate text-small">
              <Untrusted text={r.label} max={20} />
            </span>
            <span className="relative h-5 rounded-sm bg-sunk" aria-hidden="true">
              <span className="rv-bar absolute inset-y-1 left-0 rounded-sm bg-deep/85" style={{ "--i": i, width: `${(r.depth5Usd / max) * 100}%` } as React.CSSProperties} />
            </span>
            <span className="ledger text-right text-small">{usd(r.depth5Usd)}</span>
            <span className="sr-only">
              {r.label} carries {usd(r.depth5Usd)} of the index&apos;s one-sale depth, across {r.tokens} tokens; first choice for {r.leads}.
            </span>
          </li>
        ))}
      </ul>
      {rest.length > 0 && (
        <p className="mt-3 text-caption text-muted">
          {rest.length} more venues carry {usd(restUsd)}:{" "}
          {rest.map((r, i) => (
            <span key={r.label}>
              {i > 0 && ", "}
              <Untrusted text={r.label} max={20} />
            </span>
          ))}
          .
        </p>
      )}
    </div>
  );
}

/* --------------------------------------------------------------- liquidity */

export function LiquidityBars({ view, top = 10 }: { view: LiquidityView; top?: number }) {
  const rows = view.rows.slice(0, top);
  const max = Math.max(1, ...rows.map((r) => r.reserveUsd));
  return (
    <div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-caption text-muted" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-4 rounded-sm bg-water-3" /> In the pools (CoinGecko onchain)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-4 rounded-sm bg-deep" /> One sale at 5% (Jupiter quote)
        </span>
      </div>
      <ul className="mt-4 space-y-3">
        {rows.map((r, i) => (
          <li key={r.t.id} className="grid grid-cols-[5.5rem_1fr] items-center gap-x-3 gap-y-1 sm:grid-cols-[6.5rem_1fr_11rem]">
            <Link href={`/token/${r.t.id}`} className="link ledger truncate text-small">
              <Untrusted text={r.t.symbol} max={10} />
            </Link>
            <span className="relative h-6 rounded-sm bg-sunk" aria-hidden="true">
              <span className="rv-bar absolute inset-y-0.5 left-0 rounded-sm bg-water-3" style={{ "--i": i, width: `${(r.reserveUsd / max) * 100}%` } as React.CSSProperties} />
              <span
                className="rv-bar absolute inset-y-1.5 left-0 rounded-sm bg-deep"
                style={{ "--i": i, "--after": "650ms", width: `${Math.max(r.depth5Usd > 0 ? 0.4 : 0, (r.depth5Usd / max) * 100)}%` } as React.CSSProperties}
              />
            </span>
            <span className="ledger col-start-2 text-caption text-muted sm:col-start-auto sm:text-right sm:text-small">
              {usd(r.reserveUsd)} · {r.depth5Usd ? usd(r.depth5Usd) : "none"} ·{" "}
              <span className={r.depth5Usd ? "text-ink" : "text-dry"}>{pct(r.usable)}</span>
            </span>
            <span className="sr-only">
              {r.t.symbol}: {usd(r.reserveUsd)} in its pools; one sale at 5% takes {r.depth5Usd ? usd(r.depth5Usd) : "nothing"}, {pct(r.usable)} of
              it.
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ movers */

export function MoverList({ m, limit = 8 }: { m: Movers; limit?: number }) {
  const rows = m.changed.slice(0, limit);
  if (rows.length === 0)
    return (
      <p className="rounded-card border border-dashed border-line-strong p-5 text-body text-muted">
        No token crossed a rung of the ladder at 5%. Each Real Depth is where it was.
      </p>
    );
  return (
    <ul className="divide-y divide-line border-y border-line">
      {rows.map((x) => {
        const up = x.kind === "deeper" || x.kind === "refloated";
        const color = up ? "var(--color-deep)" : "var(--color-dry)";
        return (
          <li key={x.t.id} className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 py-2.5 sm:grid-cols-[8rem_1fr_auto]">
            <Link href={`/token/${x.t.id}`} className="link ledger text-small">
              <Untrusted text={x.t.symbol} max={12} />
            </Link>
            <span className="ledger col-start-1 row-start-2 text-caption text-muted sm:col-start-auto sm:row-start-auto sm:text-small">
              {x.before.depth.d5 ? usd(x.before.depth.d5) : "dry"} to {x.t.depth.d5 ? usd(x.t.depth.d5) : "dry"}
              <span className="sr-only">{up ? ", deeper" : ", shallower"}</span>
            </span>
            <span className="ledger inline-flex items-center justify-end gap-1.5 text-small" style={{ color }}>
              <Arrow dir={up ? "up" : "down"} />
              {x.kind === "refloated" ? "back" : x.kind === "dried" ? "dried" : change(x.factor)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------- history line */

/** The index total at every snapshot: Real Depth at 5%, one sale of each token. */
export function IndexHistory({ entries }: { entries: SnapshotIndexEntry[] }) {
  const first = entries[0];
  const last = entries.at(-1)!;
  return (
    <Trend
      points={entries.map((e) => ({ slot: e.slot, value: e.depth5Usd }))}
      label={`Index Real Depth at 5% over ${entries.length} snapshots: from ${usd(first.depth5Usd)} on ${slotLabel(first.slot)} to ${usd(last.depth5Usd)} on ${slotLabel(last.slot)}`}
    />
  );
}

/**
 * A value over snapshots. Text in HTML so it stays readable at any width; the line stretches.
 * step: draw as steps (the ladder moves in rungs). A null value sits on the floor and reads "none".
 */
export function Trend({ points, label, step = false }: { points: Array<{ slot: string; value: number | null }>; label: string; step?: boolean }) {
  const vals = points.map((p) => p.value ?? 0);
  const lo = Math.min(...vals) * 0.92;
  const hi = Math.max(...vals) * 1.04 || 1;
  const x = (i: number) => (points.length === 1 ? 50 : (i / (points.length - 1)) * 100);
  const y = (v: number | null) => (1 - ((v ?? 0) - lo) / (hi - lo || 1)) * 100;
  const d = points
    .map((p, i) =>
      i === 0 ? `M ${x(0).toFixed(2)} ${y(p.value).toFixed(2)}` : step ? `H ${x(i).toFixed(2)} V ${y(p.value).toFixed(2)}` : `L ${x(i).toFixed(2)} ${y(p.value).toFixed(2)}`,
    )
    .join(" ");
  const first = points[0];
  const last = points.at(-1)!;
  const v = (n: number | null) => (n ? usd(n) : "none");
  return (
    <figure role="img" aria-label={label}>
      <div className="ledger flex justify-between text-small text-ink" aria-hidden="true">
        <span>{v(first.value)}</span>
        <span>{v(last.value)}</span>
      </div>
      <div className="rv-wipe relative mx-1 my-2 h-16" aria-hidden="true">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          <line x1={0} x2={100} y1={100} y2={100} stroke="var(--color-line)" vectorEffect="non-scaling-stroke" />
          <path d={d} fill="none" stroke="var(--color-deep)" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {points.map((p, i) => (
          <span
            key={p.slot}
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-deep ${i === points.length - 1 ? "h-2.5 w-2.5" : "h-1.5 w-1.5"}`}
            style={{ left: `${x(i)}%`, top: `${y(p.value)}%` }}
          />
        ))}
      </div>
      <figcaption className="ledger flex justify-between gap-3 text-caption text-muted">
        <span>{slotLabel(first.slot)}</span>
        <span className="text-right">{slotLabel(last.slot)}</span>
      </figcaption>
    </figure>
  );
}
