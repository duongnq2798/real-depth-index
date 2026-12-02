import type { Band } from "@/lib/depth.ts";
import { BAND_LABEL } from "@/lib/depth.ts";

/** Each band has a shape as well as a colour, so colour is never the only signal. Same shapes as the chart marks. */
export const BAND_COLOR: Record<Band, string> = {
  deep: "var(--color-deep)",
  moderate: "var(--color-moderate)",
  shallow: "var(--color-shallow)",
  dry: "var(--color-dry)",
};

export function BandShape({ band, cx, cy, r = 5 }: { band: Band; cx: number; cy: number; r?: number }) {
  const color = BAND_COLOR[band];
  if (band === "deep") return <circle className="dot" cx={cx} cy={cy} r={r} fill={color} />;
  if (band === "moderate")
    return (
      <g className="dot">
        <circle cx={cx} cy={cy} r={r - 0.75} fill="var(--color-surface)" stroke={color} strokeWidth={1.5} />
        <path d={`M ${cx} ${cy - r + 0.75} A ${r - 0.75} ${r - 0.75} 0 0 0 ${cx} ${cy + r - 0.75} Z`} fill={color} />
      </g>
    );
  if (band === "shallow") return <circle className="dot" cx={cx} cy={cy} r={r - 0.75} fill="var(--color-surface)" stroke={color} strokeWidth={1.75} />;
  const d = r * 0.8;
  return <path className="dot" d={`M ${cx - d} ${cy - d} L ${cx + d} ${cy + d} M ${cx + d} ${cy - d} L ${cx - d} ${cy + d}`} stroke={color} strokeWidth={2} strokeLinecap="round" />;
}

export function BandGlyph({ band, size = 12 }: { band: Band; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" className="inline-block shrink-0 align-[-1px]">
      <BandShape band={band} cx={6} cy={6} r={5} />
    </svg>
  );
}

export function BandBadge({ band }: { band: Band }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-small" style={{ color: BAND_COLOR[band] }}>
      <BandGlyph band={band} />
      {BAND_LABEL[band]}
    </span>
  );
}

/** A small arrow drawn as SVG (the arrow glyphs are outside the font subsets). */
export function Arrow({ dir, className = "" }: { dir: "up" | "down" | "right"; className?: string }) {
  const rot = dir === "up" ? -90 : dir === "down" ? 90 : 0;
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className={`inline-block shrink-0 ${className}`}>
      <path d="M1 5h7M5.5 2 8.5 5 5.5 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" transform={`rotate(${rot} 5 5)`} />
    </svg>
  );
}

/** Text that came from outside (CoinGecko names and symbols): text node only, direction-isolated, length-capped. */
export function Untrusted({ text, max = 32, className = "" }: { text: string; max?: number; className?: string }) {
  const clean = text.replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, "").trim();
  const shown = clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
  return (
    <bdi className={className} title={clean.length > max ? clean : undefined}>
      {shown}
    </bdi>
  );
}

/** The wordmark: a sounding line with its lead, marked in fathoms. */
export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 5.5h18" stroke="var(--color-ink)" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M12 5.5v11" stroke="var(--color-ink)" strokeWidth="1.25" />
      <path d="M10 9h4M10 12.5h4" stroke="var(--color-ink)" strokeWidth="1" strokeLinecap="round" />
      <path d="M9.5 16.5h5l-1 4.5h-3z" fill="var(--color-accent)" />
    </svg>
  );
}
