import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Reads the real token file, so a colour edit that breaks contrast fails here. */
const css = readFileSync(join(process.cwd(), "src", "app", "globals.css"), "utf8");
const tokens = Object.fromEntries([...css.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
const c = (name: string) => {
  const v = tokens[name];
  if (!v) throw new Error(`missing token --color-${name}`);
  return v;
};

function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const x = parseInt(hex.slice(i, i + 2), 16) / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const SURFACES = ["paper", "surface", "sunk"];
const BANDS = ["deep", "moderate", "shallow", "dry"];
const WATER = ["paper", "water-1", "water-2", "water-3", "drying"];

describe("palette contrast (WCAG 2.2 AA)", () => {
  it.each(SURFACES)("ink is at least 7:1 on %s", (s) => expect(contrast(c("ink"), c(s))).toBeGreaterThanOrEqual(7));
  it.each(SURFACES)("muted text is at least 4.5:1 on %s", (s) => expect(contrast(c("muted"), c(s))).toBeGreaterThanOrEqual(4.5));
  it.each(["paper", "surface"])("accent links are at least 4.5:1 on %s", (s) => expect(contrast(c("accent"), c(s))).toBeGreaterThanOrEqual(4.5));
  it("text on the accent is at least 4.5:1", () => expect(contrast(c("accent-ink"), c("accent"))).toBeGreaterThanOrEqual(4.5));
  it("control borders are at least 3:1 on paper", () => expect(contrast(c("line-strong"), c("paper"))).toBeGreaterThanOrEqual(3));
  it("the hero's paper marks are at least 3:1 on paper", () => expect(contrast(c("paper-mark"), c("paper"))).toBeGreaterThanOrEqual(3));
  for (const b of BANDS) {
    it.each(["paper", "surface"])(`band ${b} text is at least 4.5:1 on %s`, (s) => expect(contrast(c(b), c(s))).toBeGreaterThanOrEqual(4.5));
    it.each(WATER)(`band ${b} chart marks are at least 3:1 on %s`, (w) => expect(contrast(c(b), c(w))).toBeGreaterThanOrEqual(3));
  }
  it("the four band colours are distinct", () => expect(new Set(BANDS.map(c)).size).toBe(4));
});
