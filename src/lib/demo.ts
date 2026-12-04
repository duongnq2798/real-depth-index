/**
 * The demo video on the home page. It plays from /public only when pressed (preload none), so the page never
 * fetches its ~15 MB on load. `seconds` is the real length (ffprobe); demo.test.ts reads the file itself and fails
 * if a recut leaves this label stale.
 */
export const DEMO = {
  src: "/demo.mp4",
  poster: "/demo-poster.jpg",
  seconds: 164,
  width: 1280,
  height: 720,
} as const;

/** A running time as a clock reads it: 178 → "2:58". */
export function clock(seconds: number): string {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
