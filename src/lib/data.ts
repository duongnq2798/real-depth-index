import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Snapshot, SnapshotIndexEntry, TokenSnapshot } from "./types.ts";

/** Snapshot files are read at build time; the site is static and rebuilds when a new snapshot is committed. */
const DATA = join(process.cwd(), "public", "data");

const read = <T,>(rel: string): T => JSON.parse(readFileSync(join(DATA, rel), "utf8")) as T;

export function latest(): Snapshot {
  return read<Snapshot>("latest.json");
}

export function snapshotIndex(): SnapshotIndexEntry[] {
  return read<SnapshotIndexEntry[]>("index.json");
}

/** Every token in the newest snapshot, plus the SOL benchmark. */
export function allTokens(s: Snapshot = latest()): TokenSnapshot[] {
  return s.benchmark ? [...s.tokens, s.benchmark] : s.tokens;
}

export interface HistoryPoint {
  date: string;
  d2: number | null;
  d5: number | null;
  d10: number | null;
  marketCapUsd: number;
}

/** One token across every snapshot it appears in, oldest first. */
export function history(id: string): HistoryPoint[] {
  const out: HistoryPoint[] = [];
  for (const e of snapshotIndex()) {
    const s = read<Snapshot>(e.file);
    const t = allTokens(s).find((x) => x.id === id);
    if (t) out.push({ date: s.date, ...t.depth, marketCapUsd: t.marketCapUsd });
  }
  return out;
}

export function fileSize(rel: string): number {
  return readFileSync(join(DATA, rel)).byteLength;
}
