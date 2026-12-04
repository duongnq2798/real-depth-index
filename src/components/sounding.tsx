"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { keepLabel, takes, useExplore, type LossKey } from "@/lib/explore";
import { LossSwitch } from "./explorer";
import { LADDER_USD } from "@/lib/depth";
import { pct, usd } from "@/lib/format";
import { depthTicks, dropOf, dropSchedule, indexAt, lineScale, logPos, MOTION, step, zones, type LineToken } from "@/lib/soundings";

/* Geometry, in SVG units. The figure scales with its column; the HTML labels sit at the same shares of it. */
const W = 440;
/** Right gutter for the scale labels. */
const GUT = 52;
/** Room left of the first line. */
const PAD = 3;
const LINES_W = W - GUT - PAD;
const TOP = 6;
/** Height shared by paper (above the surface) and depth (below), at the same height per decade on both sides. */
const ZONES = 372;

/** Scale labels in the ladder's own steps: $1k, $10k, $100k, $1M. */
const scaleLabel = (v: number) => (v >= 1e3 && v < 1e4 ? `$${v / 1e3}k` : usd(v));
const px = (v: number) => `${v.toFixed(2)}px`;

/**
 * The soundings: every index token, biggest on paper first. Above the surface, a bar for what it is worth on
 * paper; below, a line dropped to the biggest single quoted sale that kept the chosen share of every dollar, with a
 * lead at its end. Both sides are log scales with the same height per decade. A token that couldn't keep that much
 * even on the first $1k sale drops only a short line and ends in a hollow ring, which appears as it lands. On first
 * view the leads drop once, left to right, each sending out one ring as it lands; after that, a new choice moves the
 * same lines to their new depths. Point at a line (or focus it and use the arrow keys)
 * to read its token; click or Enter opens its quotes.
 */
export function Soundings({
  tokens,
  marketCapUsd,
  sums,
}: {
  /** Index tokens, largest market cap first. */
  tokens: LineToken[];
  marketCapUsd: number;
  /** One sale of each token at each loss, summed. */
  sums: Record<LossKey, number>;
}) {
  const e = useExplore();
  const router = useRouter();
  const [active, setActive] = useState<number | null>(null);
  const [settled, setSettled] = useState(false);
  const landed = useRef(0);
  const pointer = useRef("mouse");
  /** Focus that came with a press is not keyboard focus: it must not pick the first line for the reader. */
  const pressed = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const readoutId = useId();

  const n = tokens.length;
  const s = lineScale(tokens);
  const z = zones(s, ZONES);
  const PAPER = z.paper;
  const DEPTH = z.depth;
  const SURF = TOP + PAPER;
  const H = SURF + DEPTH + 12;
  const yPct = (y: number) => `${((y / H) * 100).toFixed(3)}%`;
  const pitch = LINES_W / Math.max(n, 1);
  const xOf = (i: number) => PAD + (i + 0.5) * pitch;
  const bw = Math.max(1.5, pitch * 0.56);
  const beats = dropSchedule(n);
  const end = beats.length ? beats[beats.length - 1].land : 0;
  const K = keepLabel(e.loss);
  const rung = usd(LADDER_USD[0]);
  const sale = SURF + DEPTH * logPos(e.sell, s.depth);
  const ticks = depthTicks(s);
  const paperTicks = [s.paper[1], s.paper[1] / 10].filter((v) => v > s.paper[0]);

  const drops = tokens.map((t) => dropOf(t, e.loss, s));
  const a = active !== null ? tokens[active] : null;
  const ad = active !== null ? drops[active] : null;

  const open = (i: number | null) => {
    if (i !== null && tokens[i]) router.push(`/token/${tokens[i].id}`);
  };
  const pick = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r || r.width === 0) return null;
    return indexAt((((clientX - r.left) / r.width) * W - PAD) / LINES_W, n);
  };

  return (
    <figure
      className="soundings"
      data-settled={settled ? "" : undefined}
      onAnimationEnd={(ev) => {
        // Every token has a ring from the start, and the last ring ends after the total has faded in: then it is done.
        if (ev.animationName !== "sd-ping") return;
        landed.current += 1;
        if (landed.current >= n) setSettled(true);
      }}
      style={{ "--drop": `${MOTION.drop}ms`, "--end": `${end}ms` } as React.CSSProperties}
    >
      <div className="flex items-baseline justify-between gap-3 pb-1.5">
        <span className="text-caption uppercase tracking-[0.1em] text-muted">
          On paper <span className="normal-case tracking-normal">· {n} tokens, biggest first</span>
        </span>
        <span className="ledger text-title font-medium leading-none text-ink">{usd(marketCapUsd)}</span>
      </div>

      <div
        ref={box}
        tabIndex={0}
        role="group"
        aria-label={`The soundings: ${n} tokens worth ${usd(marketCapUsd)} on paper. One sale of each, keeping ${K} of every dollar, brings ${usd(sums[e.loss])}. Use the arrow keys to read one token at a time; Enter opens its quotes.`}
        aria-describedby={readoutId}
        className="relative cursor-crosshair touch-pan-y select-none rounded-[4px]"
        onPointerDown={(ev) => {
          pointer.current = ev.pointerType;
          pressed.current = true;
        }}
        onPointerMove={(ev) => {
          if (ev.pointerType === "mouse") setActive(pick(ev.clientX));
        }}
        onPointerLeave={(ev) => {
          if (ev.pointerType === "mouse") setActive(null);
        }}
        onClick={(ev) => {
          pressed.current = false;
          const i = pick(ev.clientX);
          // A mouse click opens the line under it; a tap first reads it, and a second tap on the same line opens it.
          if (i !== null && (pointer.current === "mouse" || active === i)) open(i);
          else setActive(i);
        }}
        onFocus={() => {
          if (!pressed.current) setActive((i) => i ?? 0);
          pressed.current = false;
        }}
        onBlur={() => setActive(null)}
        onKeyDown={(ev) => {
          if (ev.key === "Enter") return open(active);
          if (ev.key === "Escape") return setActive(null);
          const next = step(active, ev.key, n);
          if (next !== active) {
            ev.preventDefault();
            setActive(next);
          }
        }}
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" aria-hidden="true">
          <rect x={0} y={SURF} width={W} height={H - SURF} fill="var(--color-water-1)" />
          {/* Which line is being read. */}
          <rect
            className="sd-cursor"
            x={0}
            y={0}
            width={pitch}
            height={H}
            fill="var(--color-accent)"
            fillOpacity={0.16}
            style={{ transform: `translateX(${px(PAD + (active ?? 0) * pitch)})`, opacity: active === null ? 0 : 1 }}
          />
          {ticks.map((t) => {
            const y = SURF + DEPTH * logPos(t, s.depth);
            return (
              <line
                key={t}
                x1={0}
                x2={PAD + LINES_W + 6}
                y1={y}
                y2={y}
                stroke="var(--color-line-strong)"
                strokeOpacity={0.45}
                strokeDasharray="2 4"
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
          {tokens.map((t, i) => {
            const x = xOf(i);
            const up = PAPER * logPos(t.marketCapUsd, s.paper);
            const d = drops[i];
            const b = beats[i];
            const ok = takes(t, e);
            const timing = { "--d": `${b.delay}ms`, "--l": `${b.land}ms` } as React.CSSProperties;
            const ring = d.unquoted ? "var(--color-line-strong)" : "var(--color-dry)";
            // Ring, alarm and lead are all drawn from the start and only shown or hidden, so each keeps the page's
            // clock: a new choice mid-intro never starts a ring late.
            const show = (on: boolean) => (on ? "visible" : "hidden");
            return (
              <g key={t.id}>
                <rect x={x - bw / 2} y={SURF - up} width={bw} height={up} fill="var(--color-paper-mark)" />
                <line
                  className="sd-line"
                  x1={x}
                  x2={x}
                  y1={SURF}
                  y2={SURF + DEPTH}
                  stroke={i === active ? "var(--color-accent)" : d.dry ? ring : "var(--color-deep)"}
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                  shapeRendering="crispEdges"
                  style={{ ...timing, transform: `scaleY(${d.pos.toFixed(4)})` }}
                />
                <g className="sd-lead" style={{ ...timing, transform: `translateY(${px(DEPTH * d.pos)})` }}>
                  <circle
                    className="sd-ping"
                    cx={x}
                    cy={SURF + 2.5}
                    r={3.4}
                    fill="none"
                    stroke="var(--color-deep)"
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                    visibility={show(!d.dry)}
                  />
                  <g className="sd-dry" visibility={show(d.dry)}>
                    <circle cx={x} cy={SURF + 2.6} r={2.7} fill="var(--color-surface)" stroke={ring} strokeWidth={1.4} />
                  </g>
                  <path
                    d={`M${x - 2.3} ${SURF - 0.5}h4.6l-0.9 6.2h-2.8z`}
                    fill={ok ? "var(--color-deep)" : "var(--color-line-strong)"}
                    visibility={show(!d.dry)}
                  />
                </g>
              </g>
            );
          })}
          <line x1={0} x2={W} y1={SURF} y2={SURF} stroke="var(--color-ink)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          {/* The reader's sale, from "Sound it yourself": leads below it take a single sale that size. */}
          <g className="sd-sale sd-late" style={{ transform: `translateY(${px(sale - SURF)})` }}>
            <line
              x1={0}
              x2={PAD + LINES_W + 6}
              y1={SURF}
              y2={SURF}
              stroke="var(--color-accent)"
              strokeWidth={1.25}
              strokeDasharray="5 3"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        </svg>

        {/* Scale labels, at the same heights as the marks they name. */}
        <div aria-hidden="true" className="ledger pointer-events-none text-[0.6875rem] leading-none text-muted">
          {paperTicks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: yPct(SURF - PAPER * logPos(t, s.paper)) }}>
              {scaleLabel(t)}
            </span>
          ))}
          {ticks.map((t) => {
            const y = SURF + DEPTH * logPos(t, s.depth);
            // The sale's own label takes the gutter when it sits on a contour.
            const hidden = Math.abs(y - sale) < 11;
            return (
              <span key={t} className={`absolute right-0 -translate-y-1/2 ${hidden ? "invisible" : ""}`} style={{ top: yPct(y) }}>
                {scaleLabel(t)}
              </span>
            );
          })}
          <div className="sd-follow sd-late absolute inset-0" style={{ transform: `translateY(${yPct(sale)})` }}>
            <span className="absolute right-0 top-0 -translate-y-1/2 font-medium text-accent">{scaleLabel(e.sell)}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line pt-2">
        <fieldset className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-deep">
          <legend className="sr-only">Keep at least, of every $1</legend>
          <span aria-hidden="true">↓ One sale each, keeping</span>
          <LossSwitch compact />
        </fieldset>
        <span className="sd-late ledger shrink-0 text-title font-medium leading-none text-deep">{usd(sums[e.loss])}</span>
      </div>

      <p id={readoutId} aria-live="polite" className="mt-3 min-h-[2.8em] text-small leading-snug text-muted">
        {a && ad ? (
          <>
            <span className="ledger font-medium text-ink">{a.symbol}</span>: {usd(a.marketCapUsd)} on paper.{" "}
            {ad.unquoted ? (
              <span>No quotes came back for it this round, so its depth is unknown.</span>
            ) : ad.dry ? (
              <span className="text-dry">
                {a.problem === "no-route" ? `No Jupiter route to USDC, not even for ${rung}.` : `Not even a ${rung} sale keeps ${K}.`}
              </span>
            ) : (
              <>
                One <span className="ledger text-deep">{usd(ad.depth)}</span> sale keeps {K}: {pct(ad.depth! / a.marketCapUsd)} of it.
              </>
            )}{" "}
            <span className="whitespace-nowrap">Click or Enter: its quotes.</span>
          </>
        ) : (
          <>Each line is one token, dropped from what it is worth on paper to the biggest single sale that keeps {K}. Point at one to read it.</>
        )}
      </p>
      <p aria-hidden="true" className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted">
        <span className="inline-flex items-center gap-1.5">
          <svg width="8" height="10" viewBox="0 0 8 10">
            <path d="M1.2 1h5.6l-1.1 7.5H2.3z" fill="var(--color-deep)" />
          </svg>
          takes your {usd(e.sell)} sale
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="8" height="10" viewBox="0 0 8 10">
            <path d="M1.2 1h5.6l-1.1 7.5H2.3z" fill="var(--color-line-strong)" />
          </svg>
          doesn&apos;t
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="10" height="10" viewBox="0 0 10 10">
            <circle cx="5" cy="5" r="3.4" fill="none" stroke="var(--color-dry)" strokeWidth="1.5" />
          </svg>
          not even {rung}
        </span>
        <span>Log scales</span>
      </p>
    </figure>
  );
}
