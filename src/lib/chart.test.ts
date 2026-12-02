import { describe, expect, it } from "vitest";
import { domainFor, placeLabels, scales, ticks } from "./chart.ts";

describe("domainFor", () => {
  it("pads to half decades so no mark sits on an edge", () => {
    const d = domainFor([28e6, 1.02e9], [1e3, 1e6]);
    expect(d.xMin).toBeCloseTo(10 ** 7);
    expect(d.xMax).toBeCloseTo(10 ** 9.5);
    expect(d.yMin).toBe(500);
    expect(d.yMax).toBeCloseTo(10 ** 6.5);
  });
});

describe("scales", () => {
  it("maps the domain onto the plot area, log-linearly", () => {
    const f = { width: 400, height: 300, left: 50, right: 10, top: 10, bottom: 30, dryStrip: 20 };
    const s = scales(f, { xMin: 1e6, xMax: 1e8, yMin: 1e3, yMax: 1e5 });
    expect(s.x(1e6)).toBe(50);
    expect(s.x(1e8)).toBe(390);
    expect(s.x(1e7)).toBe(220);
    expect(s.y(1e3)).toBe(250);
    expect(s.y(1e5)).toBe(10);
  });
});

describe("ticks", () => {
  it("gives 1× and 3× each power of ten inside the range", () => {
    expect(ticks(1e7, 3.2e9)).toEqual([1e7, 3e7, 1e8, 3e8, 1e9, 3e9]);
    expect(ticks(500, 1e6, [1])).toEqual([1e3, 1e4, 1e5, 1e6]);
  });
});

describe("placeLabels", () => {
  const bounds = { x: 0, y: 0, w: 300, h: 200 };
  it("puts a lone label to the right of its mark", () => {
    const m = placeLabels([{ id: "a", x: 100, y: 100, text: "JUP" }], { charW: 6, h: 10, gap: 8, bounds });
    expect(m.get("a")).toMatchObject({ anchor: "start", x: 108 });
  });
  it("moves a label off a neighbouring mark, and the neighbour keeps the right side", () => {
    const m = placeLabels(
      [
        { id: "a", x: 100, y: 100, text: "AAAA" },
        { id: "b", x: 130, y: 100, text: "BBBB" },
      ],
      { charW: 6, h: 10, gap: 8, bounds },
    );
    expect(m.get("a")?.anchor).toBe("end");
    expect(m.get("b")?.anchor).toBe("start");
  });
  it("never lets two labels overlap", () => {
    const pts = Array.from({ length: 12 }, (_, i) => ({ id: String(i), x: 100 + i * 3, y: 100, text: "TOKEN" }));
    const m = placeLabels(pts, { charW: 6, h: 10, gap: 8, bounds });
    const boxes = [...m.values()].map((a) => ({ x: a.anchor === "start" ? a.x : a.anchor === "end" ? a.x - 30 : a.x - 15, y: a.y }));
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) expect(Math.abs(boxes[i].x - boxes[j].x) >= 30 || Math.abs(boxes[i].y - boxes[j].y) >= 10).toBe(true);
  });
  it("keeps labels inside the frame", () => {
    const m = placeLabels([{ id: "edge", x: 295, y: 100, text: "LONGNAME" }], { charW: 6, h: 10, gap: 8, bounds });
    expect(m.get("edge")?.anchor).toBe("end");
  });
});
