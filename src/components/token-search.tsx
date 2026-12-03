"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ordinal } from "@/lib/insights";
import { oneIn, usd } from "@/lib/format";
import { matchTokens, type SearchRow } from "@/lib/search";

/**
 * Find any token from any page: a button in the header, or "/" and Ctrl/⌘+K anywhere. Searches the newest snapshot's
 * tokens in the page itself (no request), shows what each is worth on paper against its Real Depth, and opens its quotes.
 */
export function TokenSearch({ rows }: { rows: SearchRow[] }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const ids = { list: useId(), label: useId() };
  const found = matchTokens(rows, q, 8);
  const at = Math.min(active, Math.max(found.length - 1, 0));

  const open = useCallback(() => {
    setQ("");
    setActive(0);
    dialog.current?.showModal();
    input.current?.focus();
  }, []);
  const go = (id: string) => {
    dialog.current?.close();
    router.push(`/token/${id}`);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey)) {
        if (dialog.current?.open) return;
        e.preventDefault();
        open();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        className="flex h-9 items-center gap-2 rounded-pill border border-line-strong bg-surface px-3 text-small text-muted hover:border-ink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" className="shrink-0">
          <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <span className="hidden sm:inline">Find a token</span>
        <span className="sr-only sm:hidden">Find a token</span>
        <kbd className="ledger hidden rounded border border-line px-1.5 text-caption text-muted md:inline">/</kbd>
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={ids.label}
        className="token-search m-auto mt-[12vh] w-[min(36rem,calc(100vw-2rem))] rounded-card border border-line-strong bg-surface p-0 text-ink shadow-[0_24px_60px_-20px_rgb(15_26_42/0.45)]"
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="shrink-0 text-muted">
            <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <label id={ids.label} className="sr-only" htmlFor={`${ids.list}-q`}>
            Find a token by symbol or name
          </label>
          <input
            ref={input}
            id={`${ids.list}-q`}
            role="combobox"
            aria-expanded={found.length > 0}
            aria-controls={ids.list}
            aria-autocomplete="list"
            aria-activedescendant={found[at] ? `${ids.list}-${found[at].id}` : undefined}
            autoComplete="off"
            spellCheck={false}
            placeholder={`Symbol or name: ${rows.slice(1, 4).map((r) => r.symbol).join(", ")}…`}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((at + 1) % Math.max(found.length, 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((at - 1 + found.length) % Math.max(found.length, 1));
              } else if (e.key === "Enter" && found[at]) {
                e.preventDefault();
                go(found[at].id);
              }
            }}
            className="h-14 min-w-0 flex-1 bg-transparent text-lead text-ink outline-none placeholder:text-muted/70"
          />
          <kbd className="ledger hidden rounded border border-line px-1.5 text-caption text-muted sm:inline">Esc</kbd>
        </div>

        <ul id={ids.list} role="listbox" aria-label="Tokens" className="max-h-[min(26rem,60vh)] overflow-y-auto p-2">
          {found.map((r, i) => {
            const on = i === at;
            const ratio = r.d5 && r.marketCapUsd > 0 ? r.d5 / r.marketCapUsd : null;
            return (
              <li
                key={r.id}
                id={`${ids.list}-${r.id}`}
                role="option"
                aria-selected={on}
                onMouseMove={() => setActive(i)}
                onClick={() => go(r.id)}
                className={`grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 rounded-[0.5rem] px-3 py-2.5 ${on ? "bg-water-1" : ""}`}
              >
                <span className="min-w-0">
                  <span className="ledger font-medium text-ink">{r.symbol.length > 12 ? `${r.symbol.slice(0, 11)}…` : r.symbol}</span>{" "}
                  <span className="text-small text-muted">{r.name.length > 28 ? `${r.name.slice(0, 27)}…` : r.name}</span>
                  <span className="block text-caption text-muted">
                    {r.capRank === null
                      ? "benchmark, not ranked"
                      : `${ordinal(r.capRank)} on paper · ${r.d5 ? `${ordinal(r.depthRank!)} to a seller` : "can't take $1k at 95¢"}`}
                  </span>
                </span>
                <span className="ledger text-right text-small">
                  <span className="block text-muted">{usd(r.marketCapUsd)} on paper</span>
                  <span className={`block ${r.d5 ? "text-deep" : "text-dry"}`}>
                    {r.d5 ? `${usd(r.d5)} at 95¢` : "not even $1k"}
                    {ratio !== null && <span className="text-muted"> · $1 in ${oneIn(ratio)}</span>}
                  </span>
                </span>
              </li>
            );
          })}
          {found.length === 0 && <li className="px-3 py-6 text-center text-small text-muted">No token in this snapshot matches &ldquo;{q}&rdquo;.</li>}
        </ul>
        <p className="border-t border-line px-4 py-2.5 text-caption text-muted">
          {rows.length - 1} index tokens and SOL, from the snapshot on this page. ↑↓ to move, Enter to open its quotes.
        </p>
      </dialog>
    </>
  );
}
