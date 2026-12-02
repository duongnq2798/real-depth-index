/** Geometry for the depth chart: log scales, ticks, contour lines and non-overlapping labels. Pure and tested. */

export interface Frame {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  /** Height of the "dries" strip under the plot, for tokens with no Real Depth at 5%. */
  dryStrip: number;
}

export interface Domain {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

/** Half-decade bounds around the data, so no mark sits on an edge. */
export function domainFor(caps: number[], depths: number[]): Domain {
  const lo = (v: number) => 10 ** (Math.floor(Math.log10(v) * 2) / 2);
  const hi = (v: number) => 10 ** (Math.ceil(Math.log10(v) * 2) / 2);
  const minCap = Math.min(...caps);
  const maxCap = Math.max(...caps);
  const maxDepth = Math.max(1e5, ...depths);
  return {
    xMin: lo(minCap * 0.9),
    xMax: hi(maxCap * 1.1),
    yMin: 500,
    yMax: hi(maxDepth * 1.5),
  };
}

export function scales(f: Frame, d: Domain) {
  const plotBottom = f.height - f.bottom - f.dryStrip;
  const x = (v: number) => f.left + ((Math.log10(v) - Math.log10(d.xMin)) / (Math.log10(d.xMax) - Math.log10(d.xMin))) * (f.width - f.left - f.right);
  const y = (v: number) => plotBottom - ((Math.log10(v) - Math.log10(d.yMin)) / (Math.log10(d.yMax) - Math.log10(d.yMin))) * (plotBottom - f.top);
  return { x, y, plotBottom, plotRight: f.width - f.right };
}

/** 1 and 3 times each power of ten inside the domain (log-friendly ticks). */
export function ticks(min: number, max: number, steps: number[] = [1, 3]): number[] {
  const out: number[] = [];
  for (let p = Math.floor(Math.log10(min)); p <= Math.ceil(Math.log10(max)); p++) {
    for (const s of steps) {
      const v = s * 10 ** p;
      if (v >= min * 0.999 && v <= max * 1.001) out.push(v);
    }
  }
  return out;
}

export interface LabelBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

const overlaps = (a: LabelBox, b: LabelBox) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Greedy label placement, most important point first: try right, then left, then above, then below.
 * A label that fits nowhere is dropped (its mark keeps a tooltip and a link). Labels never leave the frame.
 */
export function placeLabels(
  points: Array<{ id: string; x: number; y: number; text: string }>,
  opts: { charW: number; h: number; gap: number; bounds: LabelBox; avoid?: LabelBox[] },
): Map<string, { x: number; y: number; anchor: "start" | "end" | "middle" }> {
  const placed: LabelBox[] = [...(opts.avoid ?? [])];
  const marks = points.map((p) => ({ x: p.x - 5, y: p.y - 5, w: 10, h: 10 }));
  const out = new Map<string, { x: number; y: number; anchor: "start" | "end" | "middle" }>();
  const inside = (b: LabelBox) =>
    b.x >= opts.bounds.x && b.y >= opts.bounds.y && b.x + b.w <= opts.bounds.x + opts.bounds.w && b.y + b.h <= opts.bounds.y + opts.bounds.h;
  for (const p of points) {
    const w = p.text.length * opts.charW;
    const { h, gap } = opts;
    const candidates: Array<{ box: LabelBox; at: { x: number; y: number; anchor: "start" | "end" | "middle" } }> = [
      { box: { x: p.x + gap, y: p.y - h / 2, w, h }, at: { x: p.x + gap, y: p.y + h * 0.35, anchor: "start" } },
      { box: { x: p.x - gap - w, y: p.y - h / 2, w, h }, at: { x: p.x - gap, y: p.y + h * 0.35, anchor: "end" } },
      { box: { x: p.x - w / 2, y: p.y - gap - h, w, h }, at: { x: p.x, y: p.y - gap - h * 0.15, anchor: "middle" } },
      { box: { x: p.x - w / 2, y: p.y + gap, w, h }, at: { x: p.x, y: p.y + gap + h * 0.85, anchor: "middle" } },
    ];
    for (const c of candidates) {
      if (!inside(c.box)) continue;
      if (placed.some((b) => overlaps(b, c.box))) continue;
      if (marks.some((m) => overlaps(m, c.box))) continue;
      placed.push(c.box);
      out.set(p.id, c.at);
      break;
    }
  }
  return out;
}
