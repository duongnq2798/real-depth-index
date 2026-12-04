import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LADDER_USD } from "./depth.ts";
import { depthTicks, DRY_STUB, dropOf, dropSchedule, indexAt, lineScale, logPos, MOTION, step, zones, type LineToken } from "./soundings.ts";
import type { Snapshot } from "./types.ts";

const snap = JSON.parse(readFileSync(join(process.cwd(), "public", "data", "latest.json"), "utf8")) as Snapshot;
const real: LineToken[] = [...snap.tokens]
  .sort((a, b) => b.marketCapUsd - a.marketCapUsd)
  .map((t) => ({ id: t.id, symbol: t.symbol, marketCapUsd: t.marketCapUsd, ...t.depth }));

const tok = (marketCapUsd: number, d2: number | null, d5: number | null, d10: number | null): LineToken => ({
  id: String(marketCapUsd),
  symbol: "X",
  marketCapUsd,
  d2,
  d5,
  d10,
});

describe("lineScale", () => {
  it("spans whole decades of market cap and half a decade under the deepest line at any loss", () => {
    const s = lineScale([tok(26e6, 2e3, 5e3, 1e4), tok(919e6, 5e5, 1e6, 2e6)]);
    expect(s.paper).toEqual([1e7, 1e9]);
    expect(s.depth[0]).toBe(200);
    // The deepest value is the 90¢ depth (2M), not the 95¢ one: switching loss never clips a line.
    expect(s.depth[1]).toBeCloseTo(10 ** 6.5);
  });

  it("keeps the deepest line inside the scale for the real snapshot at every loss", () => {
    const s = lineScale(real);
    for (const loss of ["d2", "d5", "d10"] as const) {
      for (const t of real) {
        const d = dropOf(t, loss, s);
        if (!d.dry) expect(d.pos).toBeLessThan(1);
      }
    }
  });
});

describe("dropOf", () => {
  const s = lineScale(real);

  it("drops each token to its stored depth on a log scale: ten times deeper is one fixed step further", () => {
    const a = dropOf(tok(1e8, null, 1e4, null), "d5", s);
    const b = dropOf(tok(1e8, null, 1e5, null), "d5", s);
    const c = dropOf(tok(1e8, null, 1e6, null), "d5", s);
    expect(a.depth).toBe(1e4);
    expect(b.pos - a.pos).toBeCloseTo(c.pos - b.pos);
    expect(c.pos).toBeGreaterThan(b.pos);
  });

  it("gives a token with no depth at that loss only the short stub, shorter than the smallest real depth", () => {
    const dry = dropOf(tok(1e8, null, null, 1e3), "d5", s);
    expect(dry).toEqual({ depth: null, pos: DRY_STUB, dry: true, unquoted: false });
    const first = dropOf(tok(1e8, null, LADDER_USD[0], null), "d5", s);
    expect(first.dry).toBe(false);
    expect(first.pos).toBeGreaterThan(DRY_STUB * 2);
    // The same token is not dry at 90¢, where $1k still kept enough.
    expect(dropOf(tok(1e8, null, null, 1e3), "d10", s).dry).toBe(false);
  });

  it("marks exactly the snapshot's null depths as dry, and every other line ends on its own number", () => {
    const drops = real.map((t) => dropOf(t, "d5", s));
    expect(drops.filter((d) => d.dry).length).toBe(real.filter((t) => t.d5 === null).length);
    drops.forEach((d, i) => {
      if (!d.dry) expect(d.pos).toBeCloseTo(logPos(real[i].d5!, s.depth));
    });
  });
});

describe("dropOf without quotes", () => {
  it("keeps a token whose round failed apart from one that was quoted and ran dry", () => {
    const s = lineScale(real);
    const failed: LineToken = { ...tok(1e8, null, null, null), problem: "error" };
    const noRoute: LineToken = { ...tok(1e8, null, null, null), problem: "no-route" };
    expect(dropOf(failed, "d5", s)).toMatchObject({ dry: true, unquoted: true });
    expect(dropOf(noRoute, "d5", s)).toMatchObject({ dry: true, unquoted: false });
  });
});

describe("zones", () => {
  it("gives a decade of paper the same height as a decade of depth, for the real snapshot", () => {
    const s = lineScale(real);
    const z = zones(s, 372);
    expect(z.paper + z.depth).toBeCloseTo(372);
    const perDecade = (h: number, [lo, hi]: readonly [number, number]) => h / Math.log10(hi / lo);
    expect(perDecade(z.paper, s.paper)).toBeCloseTo(perDecade(z.depth, s.depth));
  });
});

describe("depthTicks", () => {
  it("puts a contour at every power of ten inside the depth scale", () => {
    expect(depthTicks({ paper: [1e7, 1e9], depth: [200, 10 ** 6.5] })).toEqual([1e3, 1e4, 1e5, 1e6]);
  });
});

describe("dropSchedule", () => {
  it("drops one lead per token, left to right, each landing one drop after it leaves", () => {
    const beats = dropSchedule(real.length);
    expect(beats).toHaveLength(real.length);
    expect(beats[0].delay).toBe(MOTION.start);
    for (let i = 1; i < beats.length; i++) expect(beats[i].delay - beats[i - 1].delay).toBe(MOTION.stagger);
    for (const b of beats) expect(b.land - b.delay).toBe(MOTION.drop);
    expect(beats.at(-1)!.land).toBe(MOTION.start + (real.length - 1) * MOTION.stagger + MOTION.drop);
  });

  it("finishes the whole sounding, rings included, in under three seconds", () => {
    expect(dropSchedule(real.length).at(-1)!.land + MOTION.ping).toBeLessThan(3000);
  });
});

describe("reading one line", () => {
  it("maps a pointer across the lines to the token under it", () => {
    expect(indexAt(0, 50)).toBe(0);
    expect(indexAt(0.999, 50)).toBe(49);
    expect(indexAt(0.5, 50)).toBe(25);
    expect(indexAt(1, 50)).toBeNull();
    expect(indexAt(-0.01, 50)).toBeNull();
  });

  it("walks the lines with the arrow keys and stops at either end", () => {
    expect(step(null, "ArrowRight", 50)).toBe(0);
    expect(step(null, "ArrowLeft", 50)).toBe(49);
    expect(step(49, "ArrowRight", 50)).toBe(49);
    expect(step(0, "ArrowLeft", 50)).toBe(0);
    expect(step(10, "End", 50)).toBe(49);
    expect(step(10, "Home", 50)).toBe(0);
    expect(step(10, "a", 50)).toBe(10);
  });
});
