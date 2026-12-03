import Link from "next/link";
import { domainFor, placeLabels, scales, ticks, type Frame } from "@/lib/chart";
import { band, depthRatio } from "@/lib/depth";
import { pct, usd } from "@/lib/format";
import type { TokenSnapshot } from "@/lib/types";
import { BandShape } from "./marks";

/** Depth contours: Real Depth as a share of market cap. Shallower water is bluer, as on a nautical chart. */
const CONTOURS: Array<{ r: number; label: string; fill: string | null }> = [
  { r: 1e-2, label: "1%", fill: null },
  { r: 1e-3, label: "0.1%", fill: "var(--color-water-1)" },
  { r: 1e-4, label: "0.01%", fill: "var(--color-water-2)" },
  { r: 1e-5, label: "0.001%", fill: "var(--color-water-3)" },
];

const DRY_CAPTION = "Dries: not even $1k keeps 95¢";

/**
 * The signature chart: every token's market cap (across) against its Real Depth at 5% (down the sounding line).
 * Server-rendered SVG, every mark a link to the token's evidence.
 */
export function DepthChart({
  tokens,
  size,
  notes = {},
}: {
  tokens: TokenSnapshot[];
  size: "wide" | "narrow";
  /** Tokens the page talks about: drawn in the accent colour and, where there is room, with a short note. */
  notes?: Record<string, string>;
}) {
  const wide = size === "wide";
  const f: Frame = wide
    ? { width: 960, height: 560, left: 64, right: 20, top: 16, bottom: 44, dryStrip: 40 }
    : { width: 360, height: 480, left: 54, right: 10, top: 12, bottom: 40, dryStrip: 38 };
  const charW = wide ? 7 : 6.2;
  const fs = wide ? 11.5 : 10;

  const priced = tokens.filter((t) => t.marketCapUsd > 0);
  const d = domainFor(
    priced.map((t) => t.marketCapUsd),
    priced.map((t) => t.depth.d5 ?? 0).filter((v) => v > 0),
  );
  const s = scales(f, d);
  const plot = { x: f.left, y: f.top, w: s.plotRight - f.left, h: s.plotBottom - f.top };
  const dryY = s.plotBottom + f.dryStrip / 2;

  const points = [...priced]
    .sort((a, b) => b.marketCapUsd - a.marketCapUsd)
    .map((t) => ({
      t,
      band: band(depthRatio(t), t.depth.d5),
      x: s.x(t.marketCapUsd),
      y: t.depth.d5 ? s.y(t.depth.d5) : dryY,
    }));
  const text = (t: TokenSnapshot) => (wide && notes[t.id] ? `${t.symbol} · ${notes[t.id]}` : t.symbol);
  // What each corner of the chart means, for readers who don't read axes. Labels keep clear of them.
  const cfs = wide ? 13 : 10.5;
  const cw = wide ? 6.6 : 5.4;
  const corners = [
    // Higher is deeper (a bigger sale), further right is bigger on paper. The top-right corner sits below the contour labels.
    { text: "small but deep", x: f.left + 10, y: f.top + cfs + 6, anchor: "start" as const },
    { text: "big and deep", x: s.plotRight - 10, y: f.top + cfs + (wide ? 30 : 24), anchor: "end" as const },
    { text: "small and shallow", x: f.left + 10, y: s.plotBottom - 10, anchor: "start" as const },
    { text: "big but shallow", x: s.plotRight - 10, y: s.plotBottom - 10, anchor: "end" as const },
  ];
  const cornerBoxes = corners.map((c) => ({
    x: c.anchor === "start" ? c.x - 2 : c.x - c.text.length * cw - 2,
    y: c.y - cfs,
    w: c.text.length * cw + 4,
    h: cfs + 4,
  }));
  // Noted tokens claim their label space first; then the biggest tokens, then the rest, as far as room allows.
  const order = [...points].sort((a, b) => Number(Boolean(notes[b.t.id])) - Number(Boolean(notes[a.t.id])));
  const labels = placeLabels(
    order.map((p) => ({ id: p.t.id, x: p.x, y: p.y, text: text(p.t) })),
    {
      charW,
      h: fs + 2,
      gap: 7,
      bounds: { x: f.left, y: f.top, w: s.plotRight - f.left, h: f.height - f.bottom - f.top },
      // Keep clear of the strip's own caption.
      avoid: [{ x: f.left + 4, y: s.plotBottom + f.dryStrip - 6 - fs, w: DRY_CAPTION.length * (charW - 0.6) + 6, h: fs + 4 }, ...cornerBoxes],
    },
  );

  const below = (r: number) => {
    const pts = [d.xMin, d.xMax].map((x) => `${s.x(x)},${s.y(r * x)}`);
    return `M ${pts[0]} L ${pts[1]} L ${s.plotRight},${s.plotBottom} L ${f.left},${s.plotBottom} Z`;
  };
  const contourLabel = (r: number) => {
    // Where the contour leaves the plot: the right edge, or the top.
    const yRight = r * d.xMax;
    if (yRight <= d.yMax && yRight >= d.yMin) return { x: s.plotRight - 4, y: s.y(yRight) - 5 };
    const xTop = d.yMax / r;
    if (xTop >= d.xMin && xTop <= d.xMax) return { x: s.x(xTop) - 4, y: f.top + 12 };
    return null;
  };
  const angle = (() => {
    const dx = s.x(d.xMax) - s.x(d.xMin);
    const dy = s.y(1e-3 * d.xMax) - s.y(1e-3 * d.xMin);
    return (Math.atan2(dy, dx) * 180) / Math.PI;
  })();

  return (
    <svg viewBox={`0 0 ${f.width} ${f.height}`} className="h-auto w-full" role="group" aria-labelledby={`chart-title-${size}`}>
      {/* One string child: React treats <title> specially and mismatches on split text nodes. */}
      <title id={`chart-title-${size}`}>{`Market cap against Real Depth at 5% for ${priced.length} tokens. Each mark links to its quote evidence.`}</title>
      <defs>
        <clipPath id={`plot-${size}`}>
          <rect x={plot.x} y={plot.y} width={plot.w} height={plot.h} />
        </clipPath>
      </defs>

      {/* Water: tinted bands between contours */}
      <g clipPath={`url(#plot-${size})`}>
        <rect x={plot.x} y={plot.y} width={plot.w} height={plot.h} fill="var(--color-surface)" />
        {CONTOURS.filter((c) => c.fill).map((c) => (
          <path key={c.r} d={below(c.r)} fill={c.fill!} />
        ))}
        {CONTOURS.map((c) => (
          <line
            key={`l${c.r}`}
            x1={s.x(d.xMin)}
            y1={s.y(c.r * d.xMin)}
            x2={s.x(d.xMax)}
            y2={s.y(c.r * d.xMax)}
            stroke="var(--color-deep)"
            strokeOpacity={0.45}
            strokeWidth={1}
            strokeDasharray="5 4"
          />
        ))}
      </g>
      {CONTOURS.map((c) => {
        const at = contourLabel(c.r);
        if (!at) return null;
        return (
          <text
            key={`t${c.r}`}
            x={at.x}
            y={at.y}
            textAnchor="end"
            transform={`rotate(${angle} ${at.x} ${at.y})`}
            className="font-display italic"
            fontSize={wide ? 14 : 12}
            fill="var(--color-deep)"
          >
            {c.label}
          </text>
        );
      })}

      {corners.map((c) => (
        <text key={c.text} x={c.x} y={c.y} textAnchor={c.anchor} fontSize={cfs} className="font-display italic" fill="var(--color-muted)" opacity={0.85}>
          {c.text}
        </text>
      ))}

      {/* Drying strip: no sale of even $1k kept 95% */}
      <rect x={plot.x} y={s.plotBottom} width={plot.w} height={f.dryStrip} fill="var(--color-drying)" />
      <text x={f.left + 6} y={s.plotBottom + f.dryStrip - 6} fontSize={fs - 1} fill="var(--color-ink)" className="ledger">
        {DRY_CAPTION}
      </text>

      {/* Axes */}
      <rect x={plot.x} y={plot.y} width={plot.w} height={plot.h + f.dryStrip} fill="none" stroke="var(--color-line-strong)" strokeWidth={1} />
      {ticks(d.xMin, d.xMax).map((v) => (
        <g key={`x${v}`}>
          <line x1={s.x(v)} x2={s.x(v)} y1={s.plotBottom + f.dryStrip} y2={s.plotBottom + f.dryStrip + 5} stroke="var(--color-line-strong)" />
          <text x={s.x(v)} y={s.plotBottom + f.dryStrip + 18} textAnchor="middle" fontSize={fs} fill="var(--color-muted)" className="ledger">
            {usd(v)}
          </text>
        </g>
      ))}
      {ticks(d.yMin, d.yMax, [1]).map((v) => (
        <g key={`y${v}`}>
          <line x1={f.left - 5} x2={f.left} y1={s.y(v)} y2={s.y(v)} stroke="var(--color-line-strong)" />
          <text x={f.left - 8} y={s.y(v) + 4} textAnchor="end" fontSize={fs} fill="var(--color-muted)" className="ledger">
            {usd(v)}
          </text>
        </g>
      ))}
      <text x={s.plotRight} y={f.height - 6} textAnchor="end" fontSize={fs} fill="var(--color-ink)">
        Bigger on paper (market cap, CoinGecko) →
      </text>
      <text x={0} y={0} fontSize={fs} fill="var(--color-ink)" textAnchor="middle" transform={`translate(${wide ? 14 : 9} ${f.top + plot.h / 2}) rotate(-90)`}>
        Deeper: biggest sale keeping 95¢ →
      </text>

      {/* Marks */}
      {points.map((p, i) => {
        const l = labels.get(p.t.id);
        return (
          <Link
            key={p.t.id}
            href={`/token/${p.t.id}`}
            className="mark rv-mark"
            style={{ "--i": i } as React.CSSProperties}
            aria-label={`${p.t.symbol}: market cap ${usd(p.t.marketCapUsd)}, Real Depth at 5% ${p.t.depth.d5 ? usd(p.t.depth.d5) : "none"}`}
          >
            <title>{`${p.t.symbol} · market cap ${usd(p.t.marketCapUsd)} · Real Depth at 5% ${p.t.depth.d5 ? `${usd(p.t.depth.d5)} (${pct(depthRatio(p.t))})` : "none"}`}</title>
            <circle cx={p.x} cy={p.y} r={10} fill="transparent" />
            <BandShape band={p.band} cx={p.x} cy={p.y} r={wide ? 5 : 4.5} />
            {l && (
              <text
                x={l.x}
                y={l.y}
                textAnchor={l.anchor}
                fontSize={fs}
                fill={notes[p.t.id] ? "var(--color-accent)" : "var(--color-ink)"}
                fontWeight={notes[p.t.id] ? 600 : undefined}
                className="ledger"
                aria-hidden="true"
              >
                {text(p.t)}
              </text>
            )}
          </Link>
        );
      })}
    </svg>
  );
}
