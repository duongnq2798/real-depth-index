import { readFileSync } from "node:fs";
import { join } from "node:path";
import { writeNote, type Note } from "./notes.ts";
import { slotOfSnapshot } from "./record.ts";
import type { Snapshot, SnapshotIndexEntry, TokenSnapshot } from "./types.ts";
import { predictorRun, type PredictorRun } from "./predictors.ts";
import { weekOf, type Week } from "./week.ts";

/** Snapshot files are read at build time; the site is static and rebuilds when a new snapshot is committed. */
const DATA = join(process.cwd(), "public", "data");

const cache = new Map<string, unknown>();
const read = <T,>(rel: string): T => {
  if (!cache.has(rel)) cache.set(rel, JSON.parse(readFileSync(join(DATA, rel), "utf8")));
  return cache.get(rel) as T;
};

export function latest(): Snapshot {
  return read<Snapshot>("latest.json");
}

/** Every snapshot, oldest first. */
export function snapshotIndex(): SnapshotIndexEntry[] {
  return read<SnapshotIndexEntry[]>("index.json");
}

export function load(e: SnapshotIndexEntry): Snapshot {
  return read<Snapshot>(e.file);
}

export const slotOf = (s: Snapshot) => slotOfSnapshot(s);

/** The snapshot before the newest one, if there is one. */
export function previous(): { entry: SnapshotIndexEntry; s: Snapshot } | null {
  const idx = snapshotIndex();
  const cur = slotOf(latest());
  const before = idx.filter((e) => e.slot < cur).at(-1);
  return before ? { entry: before, s: load(before) } : null;
}

/** Every token in the newest snapshot, plus the SOL benchmark. */
export function allTokens(s: Snapshot = latest()): TokenSnapshot[] {
  return s.benchmark ? [...s.tokens, s.benchmark] : s.tokens;
}

export interface HistoryPoint {
  slot: string;
  d2: number | null;
  d5: number | null;
  d10: number | null;
  marketCapUsd: number;
}

/** One token across every snapshot it appears in, oldest first. */
export function history(id: string): HistoryPoint[] {
  const out: HistoryPoint[] = [];
  for (const e of snapshotIndex()) {
    const t = allTokens(load(e)).find((x) => x.id === id);
    if (t && t.problem?.kind !== "error") out.push({ slot: e.slot, ...t.depth, marketCapUsd: t.marketCapUsd });
  }
  return out;
}

/** One note per UTC day: the day's last snapshot against the previous day's last. Newest first. */
export function notes(): Note[] {
  const lastOfDay = new Map<string, SnapshotIndexEntry>();
  for (const e of snapshotIndex()) lastOfDay.set(e.date, e);
  const days = [...lastOfDay.values()];
  const out: Note[] = [];
  days.forEach((e, i) => {
    const prev = days[i - 1];
    out.push(writeNote(e.date, e.slot, load(e), prev ? { slot: prev.slot, s: load(prev) } : null));
  });
  return out.reverse();
}

/** Every stored sounding as one run (see week.ts). */
export function week(): Week | null {
  const idx = snapshotIndex();
  return weekOf(idx, idx.map(load));
}

/** Which CoinGecko number orders tokens by depth, newest sounding and across every stored one (see predictors.ts). */
export function predictors(): PredictorRun | null {
  return predictorRun(snapshotIndex().map((e) => ({ slot: e.slot, s: load(e) })));
}

export function fileSize(rel: string): number {
  return readFileSync(join(DATA, rel)).byteLength;
}
