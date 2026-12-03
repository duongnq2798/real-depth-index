/**
 * The daily note: a few sentences written from the difference between two snapshots.
 * Every number in it comes from the files; the code only chooses the words around them.
 */
import { depthRatio, totals } from "./depth.ts";
import { change, day, pct, usd } from "./format.ts";
import type { Snapshot, TokenSnapshot } from "./types.ts";
import { movers, type Move } from "./views.ts";

/** A run of text, or a token the page links to its own page. */
export type Part = string | { id: string; symbol: string };
export type Paragraph = Part[];

export interface Note {
  /** The UTC day the note is about, YYYY-MM-DD. */
  date: string;
  /** The snapshot it describes: the last one of that day. */
  slot: string;
  /** The snapshot it is compared with: the last one of the previous day that has one; null for the first note. */
  against: string | null;
  headline: string;
  paragraphs: Paragraph[];
}

const tok = (t: TokenSnapshot): Part => ({ id: t.id, symbol: t.symbol });

/** "A, B and C" with token links. */
function list(ts: TokenSnapshot[], each: (t: TokenSnapshot) => Part[] = (t) => [tok(t)]): Part[] {
  const out: Part[] = [];
  ts.forEach((t, i) => {
    if (i > 0) out.push(i === ts.length - 1 ? " and " : ", ");
    out.push(...each(t));
  });
  return out;
}

const moveParts = (m: Move): Part[] => [tok(m.t), ` (${usd(m.before.depth.d5)} to ${usd(m.t.depth.d5)})`];

function firstNote(date: string, slot: string, s: Snapshot): Note {
  const t = totals(s.tokens);
  const byShare = s.tokens.filter((x) => !x.problem && x.depth.d5).sort((a, b) => (depthRatio(b) ?? 0) - (depthRatio(a) ?? 0));
  const dry = s.tokens.filter((x) => !x.depth.d5);
  const paragraphs: Paragraph[] = [
    [
      `The first sounding of the index. ${t.tokens} Solana-native tokens, ${usd(t.marketCapUsd)} of market cap between them. `,
      `One sale of each, losing at most 5%, raises ${usd(t.depth5Usd)}: ${pct(t.ratio5)} of what they are worth on paper.`,
    ],
  ];
  if (byShare.length) {
    const top = byShare[0];
    paragraphs.push(["Deepest for its size: ", tok(top), `, where one ${usd(top.depth.d5)} sale is ${pct(depthRatio(top))} of its market cap.`]);
  }
  if (dry.length) paragraphs.push([`${dry.length} couldn't take even a $1,000 sale at 5%: `, ...list(dry), "."]);
  return { date, slot, against: null, headline: `First sounding: ${usd(t.marketCapUsd)} on paper, ${usd(t.depth5Usd)} in one sale each`, paragraphs };
}

export function writeNote(date: string, slot: string, now: Snapshot, against: { slot: string; s: Snapshot } | null): Note {
  if (!against) return firstNote(date, slot, now);
  const m = movers(now, against.s);
  const f = m.depth5Before ? m.depth5Now / m.depth5Before : null;
  const verb = m.depth5Now > m.depth5Before ? "rose" : m.depth5Now < m.depth5Before ? "fell" : "held";
  const headline =
    verb === "held"
      ? `Real Depth held at ${usd(m.depth5Now)} across the index`
      : `Real Depth ${verb} ${change(f).replace(/^[+−]/, "")} to ${usd(m.depth5Now)} across the index`;
  const ratioNow = m.marketCapNow ? m.depth5Now / m.marketCapNow : null;
  const ratioBefore = m.marketCapBefore ? m.depth5Before / m.marketCapBefore : null;
  const paragraphs: Paragraph[] = [
    [
      `One sale of each token, losing at most 5%, raises ${usd(m.depth5Now)}, against ${usd(m.depth5Before)} on ${day(against.slot.slice(0, 10))}. `,
      `Market cap went from ${usd(m.marketCapBefore)} to ${usd(m.marketCapNow)} (${change(m.marketCapBefore ? m.marketCapNow / m.marketCapBefore : null)}), `,
      `so one sale each now takes ${pct(ratioNow)} of it, against ${pct(ratioBefore)}.`,
    ],
  ];
  const deeper = m.changed.filter((x) => x.kind === "deeper").slice(0, 3);
  const shallower = m.changed.filter((x) => x.kind === "shallower").slice(0, 3);
  if (deeper.length || shallower.length) {
    const p: Paragraph = [];
    if (deeper.length) p.push("Deeper: ", ...list(deeper.map((x) => x.t), (t) => moveParts(deeper.find((x) => x.t === t)!)), ". ");
    if (shallower.length) p.push("Shallower: ", ...list(shallower.map((x) => x.t), (t) => moveParts(shallower.find((x) => x.t === t)!)), ".");
    paragraphs.push(p);
  } else {
    paragraphs.push(["No token crossed a rung of the ladder at 5%: each Real Depth is where it was."]);
  }
  const dried = m.changed.filter((x) => x.kind === "dried").map((x) => x.t);
  const refloated = m.changed.filter((x) => x.kind === "refloated").map((x) => x.t);
  if (dried.length) paragraphs.push(["Can no longer take a $1,000 sale at 5%: ", ...list(dried), "."]);
  if (refloated.length) paragraphs.push(["Back above $1,000 at 5%: ", ...list(refloated), "."]);
  if (m.joined.length) paragraphs.push(["New in the index: ", ...list(m.joined), "."]);
  if (m.left.length) paragraphs.push(["Left the index: ", ...list(m.left), "."]);
  return { date, slot, against: against.slot, headline, paragraphs };
}

/** Plain text of a note, for share images and descriptions. */
export function plain(p: Paragraph): string {
  return p.map((x) => (typeof x === "string" ? x : x.symbol)).join("");
}
