import { LADDER_USD } from "./depth.ts";
import type { LossKey } from "./explore.ts";

/**
 * The hero's soundings: one line per index token, dropped from the surface (its value on paper, drawn above the
 * line) to its Real Depth (the biggest single quoted sale that kept the chosen share, drawn below). Pure geometry and
 * timing, shared by the component and its tests. Every length is a stored number on a log scale; nothing is estimated.
 */
export interface LineToken {
  id: string;
  symbol: string;
  marketCapUsd: number;
  d2: number | null;
  d5: number | null;
  d10: number | null;
  /** Why a token has no depths at all: no Jupiter route even for the smallest sale, or no quote this round. */
  problem?: "no-route" | "error";
}

export type Range = readonly [lo: number, hi: number];

export interface LineScale {
  /** Above the surface: market cap, whole decades around the data. */
  paper: Range;
  /** Below: Real Depth. Starts a little under the $1k rung, so the smallest real depth is never mistaken for a dry mark. */
  depth: Range;
}

/** Share of the depth zone a dry token's short line takes: well short of the first ladder rung. */
export const DRY_STUB = 0.05;

/** Where the depth axis starts: a fifth of the first rung, so a $1k depth still drops a visible line. */
const DEPTH_FLOOR = LADDER_USD[0] / 5;

/**
 * Scales from the data. The depth side covers the deepest value at every loss, so switching 98¢/95¢/90¢ moves the
 * lines on one fixed scale and none is ever clipped.
 */
export function lineScale(tokens: LineToken[]): LineScale {
  const caps = tokens.map((t) => t.marketCapUsd).filter((v) => v > 0);
  const lo = caps.length ? 10 ** Math.floor(Math.log10(Math.min(...caps))) : 1e6;
  let hi = caps.length ? 10 ** Math.ceil(Math.log10(Math.max(...caps))) : 1e9;
  if (hi <= lo) hi = lo * 10;
  const depths = tokens.flatMap((t) => [t.d2, t.d5, t.d10]).filter((v): v is number => v !== null && v > 0);
  const maxDepth = Math.max(1e4, ...depths);
  // Half a decade of water under the deepest line, like the depth chart's bounds.
  const deep = 10 ** (Math.ceil(Math.log10(maxDepth) * 2 + 1e-9) / 2);
  return { paper: [lo, hi], depth: [DEPTH_FLOOR, deep] };
}

/**
 * How much height each side gets out of `total`: the same height per decade on both, so a decade of paper and a
 * decade of depth read alike and the gap between them is drawn to scale.
 */
export function zones(s: LineScale, total: number): { paper: number; depth: number } {
  const dec = ([lo, hi]: Range) => Math.log10(hi) - Math.log10(lo);
  const unit = total / (dec(s.paper) + dec(s.depth));
  return { paper: unit * dec(s.paper), depth: unit * dec(s.depth) };
}

/** Position of v on a log range: 0 at lo, 1 at hi, clamped. */
export function logPos(v: number, [lo, hi]: Range): number {
  if (!(v > 0)) return 0;
  const p = (Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo));
  return Math.max(0, Math.min(1, p));
}

export interface Drop {
  /** The stored depth at this loss, or null: not even the first rung kept that much. */
  depth: number | null;
  /** Length of the line as a share of the depth zone. */
  pos: number;
  dry: boolean;
  /** No quote came back this round: the stub says nothing about depth. */
  unquoted: boolean;
}

/** One token's line at a loss. A dry token (or one without quotes) drops only the short stub. */
export function dropOf(t: LineToken, loss: LossKey, s: LineScale): Drop {
  const depth = t[loss];
  if (depth === null || !(depth > 0)) return { depth: null, pos: DRY_STUB, dry: true, unquoted: t.problem === "error" };
  return { depth, pos: logPos(depth, s.depth), dry: false, unquoted: false };
}

/** The ladder rungs worth a contour on the depth side: every power of ten inside the scale. */
export function depthTicks(s: LineScale): number[] {
  const out: number[] = [];
  for (let p = Math.ceil(Math.log10(s.depth[0])); 10 ** p <= s.depth[1] * 1.0001; p++) out.push(10 ** p);
  return out;
}

/** Motion tokens (ms). */
export const MOTION = { start: 240, stagger: 24, drop: 720, ping: 720, fade: 240 } as const;

export interface Beat {
  /** When this token's lead leaves the surface. */
  delay: number;
  /** When it reaches its depth (and its ring goes out). */
  land: number;
}

/** The intro, left to right: one drop per token, each the same length of time, a fixed stagger apart. */
export function dropSchedule(n: number, m: { start: number; stagger: number; drop: number } = MOTION): Beat[] {
  return Array.from({ length: n }, (_, i) => {
    const delay = m.start + i * m.stagger;
    return { delay, land: delay + m.drop };
  });
}

/** Which token sits under a pointer at x (0..1 across the lines), or null outside them. */
export function indexAt(x: number, n: number): number | null {
  if (!(x >= 0 && x < 1) || n <= 0) return null;
  return Math.min(n - 1, Math.floor(x * n));
}

/** Arrow-key travel along the lines; stops at the ends. */
export function step(i: number | null, key: string, n: number): number | null {
  if (n <= 0) return null;
  if (key === "Home") return 0;
  if (key === "End") return n - 1;
  if (key === "ArrowRight" || key === "ArrowDown") return i === null ? 0 : Math.min(n - 1, i + 1);
  if (key === "ArrowLeft" || key === "ArrowUp") return i === null ? n - 1 : Math.max(0, i - 1);
  return i;
}
