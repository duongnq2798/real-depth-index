import { useSyncExternalStore } from "react";
import { LADDER_USD, LOSSES } from "./depth.ts";

/**
 * The reader's own sounding: a loss they'd accept and a sale size, both on the ladder that was actually quoted.
 * Shared by the hero explorer and the index table, and kept in the URL (?loss=2&sell=10000) so a link carries it.
 */
export type LossKey = keyof typeof LOSSES;
export interface Explore {
  loss: LossKey;
  sell: number;
}

export const LOSS_KEYS: LossKey[] = ["d2", "d5", "d10"];
export const DEFAULT_EXPLORE: Explore = { loss: "d5", sell: 1e4 };

const lossPct = (k: LossKey) => Math.round(LOSSES[k] * 100);

/** Reads a query string; anything not on the quoted ladder falls back to the default. */
export function parseExplore(search: string): Explore {
  const q = new URLSearchParams(search);
  const loss = LOSS_KEYS.find((k) => String(lossPct(k)) === q.get("loss")) ?? DEFAULT_EXPLORE.loss;
  const n = Number(q.get("sell"));
  const sell = (LADDER_USD as readonly number[]).includes(n) ? n : DEFAULT_EXPLORE.sell;
  return { loss, sell };
}

/** The query string for a state; empty for the default, so the plain address stays plain. */
export function exploreQuery(e: Explore): string {
  if (e.loss === DEFAULT_EXPLORE.loss && e.sell === DEFAULT_EXPLORE.sell) return "";
  return `?${new URLSearchParams({ loss: String(lossPct(e.loss)), sell: String(e.sell) }).toString()}`;
}

/** Does a token with these depths take a single `sell` sale while losing at most the chosen share? Read off its quotes. */
export function takes(depth: { d2: number | null; d5: number | null; d10: number | null }, e: Explore): boolean {
  const d = depth[e.loss];
  return d !== null && d >= e.sell;
}

export const lossLabel = (k: LossKey) => `${lossPct(k)}%`;
/** The same choice said the plain way: what the seller keeps of every dollar. 5% lost is "95¢". */
export const keepLabel = (k: LossKey) => `${100 - lossPct(k)}¢`;

let current: Explore | null = null;
const listeners = new Set<() => void>();

function snapshot(): Explore {
  current ??= parseExplore(window.location.search);
  return current;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function setExplore(next: Explore) {
  current = next;
  const url = `${window.location.pathname}${exploreQuery(next)}${window.location.hash}`;
  window.history.replaceState(window.history.state, "", url);
  for (const cb of listeners) cb();
}

/** The current choice: the default on the server and during hydration, then whatever the URL says. */
export function useExplore(): Explore {
  return useSyncExternalStore(subscribe, snapshot, () => DEFAULT_EXPLORE);
}
