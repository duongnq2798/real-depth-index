import Link from "next/link";
import { ticks } from "@/lib/chart";
import { band, depthRatio, LADDER_USD, LOSSES } from "@/lib/depth";
import { kept, usd } from "@/lib/format";
import type { TokenSnapshot } from "@/lib/types";
import { BAND_COLOR } from "./marks";

const FRAMES = {
  wide: { width: 960, height: 440, left: 64, right: 84, top: 18, bottom: 46, font: 12 },
  narrow: { width: 360, height: 400, left: 44, right: 14, top: 14, bottom: 44, font: 11 },
} as const;

const FLOOR = 0.8;
const CEIL = 1.01;

/**
 * The cliff: one line per token, sale size across, share of value kept down. Every vertex is a recorded
 * Jupiter quote; lines stop where the sounding stopped. A sale that kept less than 80% is drawn to the floor.
 */
export function CliffChart({
  tokens,
  benchmark,
  highlight,
  size,
}: {
  tokens: TokenSnapshot[];
  benchmark: TokenSnapshot | null;
  highlight: string[];
  size: keyof typeof FRAMES;
}) {
  const f = FRAMES[size];
  const xMin = LADDER_USD[0];
  const xMax = LADDER_USD[LADDER_USD.length - 1];
  const plotRight = f.width - f.right;
  const plotBottom = f.height - f.bottom;
  const x = (v: number) => f.left + ((Math.log10(v) - Math.log10(xMin)) / (Math.log10(xMax) - Math.log10(xMin))) * (plotRight - f.left);
  const y = (k: number) => f.top + ((CEIL - Math.max(FLOOR, Math.min(CEIL, k))) / (CEIL - FLOOR)) * (plotBottom - f.top);
  const xs = ticks(xMin, xMax, size === "wide" ? [1] : [1]);
  const guides = [1 - LOSSES.d2, 1 - LOSSES.d5, 1 - LOSSES.d10];
  const hl = new Set(highlight);
  const all = [...tokens, ...(benchmark ? [benchmark] : [])].filter((t) => t.soundings.length > 0);
  // Highlighted lines last, so they draw on top.
  all.sort((a, b) => Number(hl.has(a.id)) - Number(hl.has(b.id)));

  const ends = new Map<string, number>();
  for (const t of all.filter((t) => hl.has(t.id))) {
    const last = [...t.soundings].sort((a, b) => a.usd - b.usd).at(-1)!;
    ends.set(t.id, y(last.kept));
  }
  // Keep end labels of highlighted lines apart vertically (wide only; the narrow chart labels on hover).
  const labelY = spread(ends, f.font + 3, f.top + f.font, plotBottom);

  return (
    <svg
      viewBox={`0 0 ${f.width} ${f.height}`}
      className="cliff h-auto w-full"
      role="group"
      aria-label={`The cliff: share of value kept as the sale grows, one line per token, ${all.length} lines`}
    >
      {/* Ladder rungs */}
      {xs.map((v) => (
        <g key={v}>
          <line x1={x(v)} x2={x(v)} y1={f.top} y2={plotBottom} stroke="var(--color-line)" />
          <text x={x(v)} y={plotBottom + 18} textAnchor="middle" fontSize={f.font} className="ledger" fill="var(--color-muted)">
            {usd(v)}
          </text>
        </g>
      ))}
      {/* Loss guides */}
      {guides.map((g) => (
        <g key={g}>
          <line x1={f.left} x2={plotRight} y1={y(g)} y2={y(g)} stroke="var(--color-line-strong)" strokeDasharray="4 4" />
          <text x={f.left - 6} y={y(g) + 4} textAnchor="end" fontSize={f.font} className="ledger" fill="var(--color-muted)">
            {Math.round(g * 100)}¢
          </text>
        </g>
      ))}
      <text x={f.left - 6} y={y(1) + 4} textAnchor="end" fontSize={f.font} className="ledger" fill="var(--color-muted)">
        $1
      </text>
      <line x1={f.left} x2={plotRight} y1={y(1)} y2={y(1)} stroke="var(--color-line)" />
      <rect x={f.left} y={y(FLOOR) - 1} width={plotRight - f.left} height={2} fill="var(--color-dry)" opacity={0.5} />
      <text x={(f.left + plotRight) / 2} y={f.height - 6} textAnchor="middle" fontSize={f.font} fill="var(--color-muted)">
        One sale, in USD at the CoinGecko price (log scale)
      </text>
      <text
        transform={`translate(${size === "wide" ? 16 : 11} ${(f.top + plotBottom) / 2}) rotate(-90)`}
        textAnchor="middle"
        fontSize={f.font}
        fill="var(--color-muted)"
      >
        Kept of every $1
      </text>

      {all.map((t, i) => {
        const isSol = t.id === benchmark?.id;
        const pts = [...t.soundings].sort((a, b) => a.usd - b.usd);
        const d = pts.map((p, i) => `${i ? "L" : "M"} ${x(p.usd).toFixed(1)} ${y(p.kept).toFixed(1)}`).join(" ");
        const last = pts.at(-1)!;
        const fell = last.kept < FLOOR;
        const color = isSol ? "var(--color-ink)" : BAND_COLOR[band(depthRatio(t), t.depth.d5)];
        const on = hl.has(t.id);
        const ly = labelY.get(t.id) ?? y(last.kept);
        const label = t.symbol;
        const summary = `${t.symbol}: ${pts
          .map((p) => `${usd(p.usd)} keeps ${p.noRoute ? "nothing, no route" : kept(p.kept)}`)
          .join("; ")}`;
        return (
          <Link
            key={t.id}
            href={`/token/${t.id}`}
            className={`trace${on ? " hl" : ""}`}
            aria-label={summary}
            style={{ "--i": i, "--c": color } as React.CSSProperties}
          >
            <title>{summary}</title>
            {/* A wide invisible stroke makes thin lines easy to point at. */}
            <path d={d} fill="none" stroke="transparent" strokeWidth={10} />
            {/* Drawn from the $1k quote outward when the chart scrolls in; SOL keeps its dashes and fades in instead. */}
            <path
              className={`line ${isSol ? "rv-fade" : "rv-draw"}`}
              pathLength={isSol ? undefined : 1}
              d={d}
              fill="none"
              stroke="var(--c)"
              strokeWidth={on ? 2.25 : 1.25}
              strokeDasharray={isSol ? "6 3" : undefined}
              strokeLinejoin="round"
            />
            {fell && <circle className="line rv-fade" cx={x(last.usd)} cy={y(FLOOR)} r={2.5} fill="var(--c)" />}
            <text
              className={`ledger tag rv-fade${on && size === "wide" ? " shown" : ""}`}
              x={size === "wide" ? plotRight + 8 : Math.min(x(last.usd) + 4, plotRight - 4)}
              y={size === "wide" && on ? ly + 4 : y(last.kept) - 6}
              textAnchor={size === "wide" ? "start" : "end"}
              fontSize={f.font}
              fill={color}
              fontWeight={600}
            >
              {label}
            </text>
            {size === "wide" && on && (
              <line className="rv-fade" x1={x(last.usd) + 3} x2={plotRight + 5} y1={y(last.kept)} y2={ly} stroke={color} strokeWidth={0.75} opacity={0.6} />
            )}
          </Link>
        );
      })}
      {/* The line every Real Depth on the index is held to; drawn last, on a paper halo, so the traces never cover it. */}
      <text x={f.left + 6} y={y(1 - LOSSES.d5) - 5} fontSize={f.font} fill="var(--color-ink)" className="font-display italic" stroke="var(--color-surface)" strokeWidth={4} paintOrder="stroke" pointerEvents="none">
        {size === "wide" ? "the 95¢ line: a line that dips below it lost more than 5¢ per $1" : "the 95¢ line"}
      </text>
    </svg>
  );
}

/** Spread label positions so none sits closer than `gap` to the next, inside [min, max]. */
function spread(ys: Map<string, number>, gap: number, min: number, max: number): Map<string, number> {
  const items = [...ys].sort((a, b) => a[1] - b[1]).map(([id, v]) => ({ id, v: Math.max(min, Math.min(max, v)) }));
  for (let i = 1; i < items.length; i++) items[i].v = Math.max(items[i].v, items[i - 1].v + gap);
  const over = items.length ? items[items.length - 1].v - max : 0;
  if (over > 0) for (const it of items) it.v -= over;
  for (let i = items.length - 2; i >= 0; i--) items[i].v = Math.min(items[i].v, items[i + 1].v - gap);
  return new Map(items.map((it) => [it.id, it.v]));
}
