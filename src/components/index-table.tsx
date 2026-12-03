"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import type { Band } from "@/lib/depth";
import { keepLabel, takes, useExplore } from "@/lib/explore";
import { change, count, pct, usd } from "@/lib/format";
import type { MoveKind } from "@/lib/views";
import { Arrow, BAND_COLOR, BandGlyph, Untrusted } from "./marks";

/** One index token, flattened for the table. Built on the server from the snapshot files. */
export interface IndexRow {
  id: string;
  symbol: string;
  name: string;
  sector: string;
  marketCapUsd: number;
  capRank: number;
  depthRank: number;
  d2: number | null;
  d5: number | null;
  d10: number | null;
  share: number | null;
  band: Band;
  reserveUsd: number | null;
  usable: number | null;
  holders: number | null;
  /** Change in Real Depth at 5% since the previous snapshot; "new" if it wasn't in it; null if either side couldn't be sounded. */
  move: { kind: MoveKind; factor: number | null } | "new" | null;
}

type Key = "depthRank" | "symbol" | "sector" | "marketCapUsd" | "d2" | "d5" | "d10" | "share" | "reserveUsd" | "usable" | "holders" | "move";

const COLUMNS: Array<{ key: Key; label: string; sub?: string; numeric: boolean; first: "asc" | "desc"; wide?: boolean }> = [
  { key: "depthRank", label: "#", numeric: true, first: "asc" },
  { key: "symbol", label: "Token", numeric: false, first: "asc" },
  { key: "sector", label: "Sector", numeric: false, first: "asc", wide: true },
  { key: "marketCapUsd", label: "Market cap", numeric: true, first: "desc" },
  { key: "d2", label: "Real Depth", sub: "at 2%", numeric: true, first: "desc", wide: true },
  { key: "d5", label: "Real Depth", sub: "at 5%", numeric: true, first: "desc" },
  { key: "d10", label: "Real Depth", sub: "at 10%", numeric: true, first: "desc", wide: true },
  { key: "share", label: "Share of", sub: "market cap", numeric: true, first: "desc" },
  { key: "reserveUsd", label: "In pools", sub: "CoinGecko", numeric: true, first: "desc" },
  { key: "usable", label: "Usable", sub: "of pools", numeric: true, first: "desc" },
  { key: "holders", label: "Holders", numeric: true, first: "desc", wide: true },
  { key: "move", label: "Since", sub: "last", numeric: true, first: "desc" },
];

const moveValue = (m: IndexRow["move"]): number | null => {
  if (!m || m === "new") return null;
  if (m.kind === "refloated") return Infinity;
  if (m.kind === "dried") return -Infinity;
  if (m.kind === "same") return 0;
  return Math.log(m.factor ?? 1);
};

function value(r: IndexRow, k: Key): number | string | null {
  if (k === "move") return moveValue(r.move);
  if (k === "d2" || k === "d5" || k === "d10") return r[k] ?? 0;
  return r[k];
}

export function IndexTable({ rows, since }: { rows: IndexRow[]; since: string | null }) {
  const [sort, setSort] = useState<{ key: Key; dir: "asc" | "desc" }>({ key: "depthRank", dir: "asc" });
  const [sector, setSector] = useState("all");
  const [query, setQuery] = useState("");
  // Follows the hero explorer: keep only tokens that take the reader's chosen sale at their chosen loss.
  const [onlyTakers, setOnlyTakers] = useState(false);
  const e = useExplore();
  const ids = { search: useId(), sector: useId(), sort: useId(), status: useId(), takers: useId() };

  const sectors = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows) m.set(r.sector, (m.get(r.sector) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [rows]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = rows.filter(
      (r) =>
        (sector === "all" || r.sector === sector) &&
        (!q || r.symbol.toLowerCase().includes(q) || r.name.toLowerCase().includes(q)) &&
        (!onlyTakers || takes(r, e)),
    );
    const dir = sort.dir === "asc" ? 1 : -1;
    return out.sort((a, b) => {
      const va = value(a, sort.key);
      const vb = value(b, sort.key);
      // Missing values sit at the bottom whichever way the column is sorted.
      if (va === null && vb === null) return a.depthRank - b.depthRank;
      if (va === null) return 1;
      if (vb === null) return -1;
      const c = typeof va === "string" ? va.localeCompare(vb as string) : (va as number) - (vb as number);
      return c === 0 || Number.isNaN(c) ? a.depthRank - b.depthRank : c * dir;
    });
  }, [rows, sector, query, sort, onlyTakers, e]);

  // Without an earlier snapshot there is nothing to compare: the change column is left out.
  const columns = since ? COLUMNS : COLUMNS.filter((c) => c.key !== "move");
  const toggle = (key: Key) => {
    const col = COLUMNS.find((c) => c.key === key)!;
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: col.first }));
  };

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <label htmlFor={ids.search} className="flex flex-col gap-1 text-caption text-muted sm:w-56">
          Find a token
          <input
            id={ids.search}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Symbol or name"
            autoComplete="off"
            spellCheck={false}
            className="h-10 rounded-md border border-line-strong bg-surface px-3 text-body text-ink placeholder:text-muted"
          />
        </label>
        <label htmlFor={ids.sector} className="flex flex-col gap-1 text-caption text-muted sm:w-56">
          Sector
          <select
            id={ids.sector}
            value={sector}
            onChange={(e) => setSector(e.target.value)}
            className="h-10 rounded-md border border-line-strong bg-surface px-2 text-body text-ink"
          >
            <option value="all">All sectors ({rows.length})</option>
            {sectors.map(([s, n]) => (
              <option key={s} value={s}>
                {s} ({n})
              </option>
            ))}
          </select>
        </label>
        <label htmlFor={ids.sort} className="flex flex-col gap-1 text-caption text-muted md:hidden">
          Sort by
          <select
            id={ids.sort}
            value={`${sort.key}:${sort.dir}`}
            onChange={(e) => {
              const [key, dir] = e.target.value.split(":") as [Key, "asc" | "desc"];
              setSort({ key, dir });
            }}
            className="h-10 rounded-md border border-line-strong bg-surface px-2 text-body text-ink"
          >
            <option value="depthRank:asc">Real Depth at 5%, deepest first</option>
            <option value="share:desc">Share of market cap, highest first</option>
            <option value="share:asc">Share of market cap, lowest first</option>
            <option value="marketCapUsd:desc">Market cap, largest first</option>
            <option value="usable:desc">Usable share of pools, highest first</option>
            <option value="usable:asc">Usable share of pools, lowest first</option>
            <option value="reserveUsd:desc">In pools, most first</option>
            {since && <option value="move:desc">Since last snapshot, risers first</option>}
            {since && <option value="move:asc">Since last snapshot, fallers first</option>}
            <option value="symbol:asc">Symbol, A to Z</option>
          </select>
        </label>
        <label htmlFor={ids.takers} className="flex h-10 items-center gap-2 text-small text-ink sm:self-end">
          <input
            id={ids.takers}
            type="checkbox"
            checked={onlyTakers}
            onChange={(ev) => setOnlyTakers(ev.target.checked)}
            className="size-4 accent-[var(--color-accent)]"
          />
          Only tokens that take a <span className="ledger">{usd(e.sell)}</span> sale keeping {keepLabel(e.loss)} per $1
        </label>
        <p id={ids.status} role="status" className="text-small text-muted sm:ml-auto sm:pb-2.5">
          {shown.length === rows.length ? `${rows.length} tokens` : `${shown.length} of ${rows.length} tokens`}
        </p>
      </div>

      {shown.length === 0 ? (
        <div className="mt-5 rounded-card border border-dashed border-line-strong p-6 text-body text-muted">
          No token matches.{" "}
          <button
            type="button"
            className="text-accent underline underline-offset-2"
            onClick={() => {
              setQuery("");
              setSector("all");
              setOnlyTakers(false);
            }}
          >
            Show all {rows.length}
          </button>
        </div>
      ) : (
        <>
          <div className="mt-5 hidden md:block">
            <table className="w-full border-collapse text-small">
              <caption className="sr-only">
                Index tokens with market cap, Real Depth at 2%, 5% and 10% loss, share of market cap, CoinGecko pool reserves, usable share and
                holders. Column headers sort the table.
              </caption>
              <thead>
                <tr className="border-b border-line-strong text-left align-bottom text-caption text-muted">
                  {columns.map((c) => {
                    const active = sort.key === c.key;
                    return (
                      <th
                        key={c.key}
                        scope="col"
                        aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
                        className={`py-1.5 pr-2 font-normal ${c.numeric && c.key !== "depthRank" ? "text-right" : ""} ${c.wide ? "hidden xl:table-cell" : ""}`}
                      >
                        <button
                          type="button"
                          onClick={() => toggle(c.key)}
                          className={`inline-flex items-end gap-1 rounded px-1 py-1 text-left leading-tight hover:text-ink ${active ? "font-medium text-ink" : ""} ${c.numeric && c.key !== "depthRank" ? "flex-row-reverse text-right" : ""}`}
                        >
                          <span>
                            {c.label}
                            {c.sub && (
                              <>
                                <br />
                                {c.sub}
                              </>
                            )}
                          </span>
                          <SortMark active={active} dir={sort.dir} />
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id} className="border-b border-line hover:bg-surface">
                    <td className="ledger py-2.5 pr-2 pl-1 text-muted">{r.depthRank}</td>
                    <th scope="row" className="py-2.5 pr-2 text-left font-normal">
                      <Link href={`/token/${r.id}`} className="group inline-flex flex-col">
                        <span className="ledger font-medium text-ink group-hover:text-accent group-hover:underline">
                          <Untrusted text={r.symbol} max={12} />
                        </span>
                        <span className="text-caption text-muted">
                          <Untrusted text={r.name} max={20} />
                        </span>
                      </Link>
                    </th>
                    <td className="hidden py-2.5 pr-2 text-caption text-muted xl:table-cell">{r.sector}</td>
                    <td className="ledger py-2.5 pr-2 text-right">{usd(r.marketCapUsd)}</td>
                    <td className="ledger hidden py-2.5 pr-2 text-right text-muted xl:table-cell">{r.d2 ? usd(r.d2) : "none"}</td>
                    <td className="ledger py-2.5 pr-2 text-right font-medium" style={{ color: BAND_COLOR[r.band] }}>
                      <span className="inline-flex items-center gap-1.5">
                        <BandGlyph band={r.band} size={10} />
                        {r.d5 ? usd(r.d5) : "none"}
                      </span>
                    </td>
                    <td className="ledger hidden py-2.5 pr-2 text-right text-muted xl:table-cell">{r.d10 ? usd(r.d10) : "none"}</td>
                    <td className="ledger py-2.5 pr-2 text-right">{pct(r.share)}</td>
                    <td className="ledger py-2.5 pr-2 text-right text-muted">{r.reserveUsd ? usd(r.reserveUsd) : "n/a"}</td>
                    <td className="ledger py-2.5 pr-2 text-right">{r.usable === null ? "n/a" : pct(r.usable)}</td>
                    <td className="ledger hidden py-2.5 pr-2 text-right text-muted xl:table-cell">{count(r.holders)}</td>
                    {since && (
                      <td className="ledger py-2.5 pr-1 text-right">
                        <MoveCell move={r.move} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ol className="mt-5 divide-y divide-line border-y border-line md:hidden">
            {shown.map((r) => (
              <li key={r.id}>
                <Link href={`/token/${r.id}`} className="grid grid-cols-[2rem_1fr_auto] items-baseline gap-x-3 py-3">
                  <span className="ledger text-caption text-muted">{r.depthRank}</span>
                  <span className="min-w-0">
                    <span className="ledger font-medium text-ink">
                      <Untrusted text={r.symbol} max={12} />
                    </span>{" "}
                    <span className="text-caption text-muted">{r.sector}</span>
                    <span className="ledger block text-caption text-muted">
                      {usd(r.marketCapUsd)} cap · {pct(r.share)}
                      {r.usable !== null && ` · ${pct(r.usable)} of pools`}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="ledger inline-flex items-center gap-1.5 text-small font-medium" style={{ color: BAND_COLOR[r.band] }}>
                      <BandGlyph band={r.band} size={10} />
                      {r.d5 ? usd(r.d5) : "none"}
                    </span>
                    {since && (
                      <span className="ledger block text-caption">
                        <MoveCell move={r.move} />
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </>
      )}
      <p className="mt-3 text-caption text-muted">
        In pools: USD held in the token&apos;s pools, both sides, from CoinGecko onchain. Usable: Real Depth at 5% ÷ that.
        {since ? ` Since last: change in Real Depth at 5% since ${since}.` : ""}
      </p>
    </div>
  );
}

function SortMark({ active, dir }: { active: boolean; dir: "asc" | "desc" }) {
  return (
    <svg width="8" height="10" viewBox="0 0 8 10" aria-hidden="true" className={`mb-0.5 shrink-0 ${active ? "opacity-100" : "opacity-30"}`}>
      <path d="M4 1 7 4H1z" fill="currentColor" opacity={active && dir === "desc" ? 0.25 : 1} />
      <path d="M4 9 1 6h6z" fill="currentColor" opacity={active && dir === "asc" ? 0.25 : 1} />
    </svg>
  );
}

function MoveCell({ move }: { move: IndexRow["move"] }) {
  if (!move) return <span className="text-muted">n/a</span>;
  if (move === "new") return <span className="text-muted">new</span>;
  if (move.kind === "same") return <span className="text-muted">same</span>;
  const up = move.kind === "deeper" || move.kind === "refloated";
  return (
    <span className="inline-flex items-center gap-1" style={{ color: up ? "var(--color-deep)" : "var(--color-dry)" }}>
      <Arrow dir={up ? "up" : "down"} />
      {move.kind === "refloated" ? "back" : move.kind === "dried" ? "dried" : change(move.factor)}
      <span className="sr-only">{up ? " deeper" : " shallower"}</span>
    </span>
  );
}
