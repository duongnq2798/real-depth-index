"use client";

import { useId, useState } from "react";

/**
 * Plain-words glossary, right where a word is read. The note opens on hover, on keyboard focus and on tap (a tap
 * focuses the button), closes on Escape, and screen readers get it as the word's description.
 */
export const GLOSSARY = {
  "market cap": "What a token is worth on paper: today's price times every coin in circulation. Price and supply from CoinGecko.",
  "real depth":
    "The biggest single sale the market takes right now while you keep at least 95¢ of every dollar it is worth on paper. Read off a live Jupiter quote, never estimated.",
  jupiter: "Solana's main trade router. Ask it to sell a token and it quotes how many dollars (USDC) you would get back, across every exchange it can reach.",
  quote: "A price offered for a trade of a given size, right now. Nothing is traded: it is what you would get if you clicked sell.",
  pool: "A pot of two tokens, say BONK and USDC, that anyone can trade against automatically. The more money in it near today's price, the bigger the sale it can absorb.",
  dex: "A decentralised exchange: trading pools that run on the blockchain itself, with no company in the middle.",
  "solana-native": "A token born on Solana, rather than a copy bridged in from another chain.",
  usdc: "A dollar token: 1 USDC is meant to be worth $1. Every quote here sells into it.",
} as const;

export type TermKey = keyof typeof GLOSSARY;

/** How the word is written when the sentence doesn't say otherwise. */
const WORD: Partial<Record<TermKey, string>> = { "real depth": "Real Depth", jupiter: "Jupiter", dex: "DEX", usdc: "USDC", "solana-native": "Solana-native" };

export function Term({ k, children }: { k: TermKey; children?: React.ReactNode }) {
  const id = useId();
  // Escape closes the note (WCAG 1.4.13) until the pointer leaves or focus moves on.
  const [shut, setShut] = useState(false);
  // Near the right edge, the note opens leftward instead.
  const [flip, setFlip] = useState(false);
  const place = (el: HTMLElement) => setFlip(el.getBoundingClientRect().left > window.innerWidth - 330);
  return (
    <span
      className="term"
      data-shut={shut ? "" : undefined}
      data-flip={flip ? "" : undefined}
      onPointerEnter={(e) => place(e.currentTarget)}
      onFocus={(e) => place(e.currentTarget)}
      onKeyDown={(e) => e.key === "Escape" && setShut(true)}
      onPointerLeave={() => setShut(false)}
      onBlur={() => setShut(false)}
    >
      <button type="button" aria-describedby={id} className="term-word">
        {children ?? WORD[k] ?? k}
      </button>
      <span id={id} role="tooltip" className="term-note">
        {GLOSSARY[k]}
      </span>
    </span>
  );
}
