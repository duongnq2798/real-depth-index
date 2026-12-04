import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { clock, DEMO } from "./demo";

const pub = (p: string) => join(process.cwd(), "public", p.replace(/^\//, ""));

/** The movie's length from its own header (the mvhd box): duration over timescale, in seconds. */
function mp4Seconds(buf: Buffer): number {
  const i = buf.indexOf("mvhd");
  if (i < 0) throw new Error("no mvhd box");
  // After the type: version (1 byte) and flags (3), then creation and modification times (4 bytes each, 8 in version 1).
  const version = buf[i + 4];
  if (version === 1) return Number(buf.readBigUInt64BE(i + 28)) / buf.readUInt32BE(i + 24);
  return buf.readUInt32BE(i + 20) / buf.readUInt32BE(i + 16);
}

/** Width and height from a JPEG's start-of-frame marker. */
function jpegSize(buf: Buffer): { width: number; height: number } {
  let o = 2;
  while (o < buf.length) {
    const marker = buf[o + 1];
    if (marker >= 0xc0 && marker <= 0xc3) return { height: buf.readUInt16BE(o + 5), width: buf.readUInt16BE(o + 7) };
    o += 2 + buf.readUInt16BE(o + 2);
  }
  throw new Error("no SOF marker");
}

describe("clock", () => {
  it("reads like a player's timer", () => {
    expect(clock(178.16)).toBe("2:58");
    expect(clock(65)).toBe("1:05");
    expect(clock(59.6)).toBe("1:00");
  });
});

describe("the demo video on the home page", () => {
  it("shows the length the file really has", () => {
    const secs = mp4Seconds(readFileSync(pub(DEMO.src)));
    expect(clock(secs)).toBe(clock(DEMO.seconds));
  });

  it("has a light poster the size of the video", () => {
    const file = pub(DEMO.poster);
    expect(statSync(file).size).toBeLessThan(150 * 1024);
    expect(jpegSize(readFileSync(file))).toEqual({ width: DEMO.width, height: DEMO.height });
  });
});
