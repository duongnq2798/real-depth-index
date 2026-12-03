"use client";

import { useSyncExternalStore } from "react";

/** Snapshots are scheduled at minute 30 of every sixth UTC hour (.github/workflows/snapshot.yml). */
const EVERY_H = 6;
const AT_MIN = 30;

const TICK = 30_000;
const subscribe = (cb: () => void) => {
  const id = window.setInterval(cb, TICK / 3);
  return () => window.clearInterval(id);
};

function next(now: Date): Date {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, AT_MIN));
  while (d <= now) d.setUTCHours(d.getUTCHours() + EVERY_H);
  return d;
}

/**
 * When the next scheduled sounding is due, counted down in the reader's clock. Rendered only in the browser
 * (the page itself is static), and worded as "scheduled": GitHub can start a scheduled run late.
 */
export function NextSounding() {
  // A clock in half-minute ticks: stable between ticks, absent on the server (the page is static).
  const tick = useSyncExternalStore(subscribe, () => Math.floor(Date.now() / TICK), () => null);
  if (tick === null) return null;
  const now = new Date(tick * TICK);
  const at = next(now);
  const mins = Math.max(1, Math.round((at.getTime() - now.getTime()) / 60_000));
  const h = Math.floor(mins / 60);
  const left = h ? `${h}h ${String(mins % 60).padStart(2, "0")}m` : `${mins}m`;
  return (
    <span>
      {" · "}next sounding scheduled {String(at.getUTCHours()).padStart(2, "0")}:{AT_MIN} UTC, in {left}
    </span>
  );
}
