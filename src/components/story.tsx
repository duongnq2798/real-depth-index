import Link from "next/link";
import { depthRatio } from "@/lib/depth";
import { pct, price, usd, usdExact } from "@/lib/format";
import type { Walkthrough } from "@/lib/insights";
import type { TokenSnapshot } from "@/lib/types";
import { Untrusted } from "./marks";
import { Reveal } from "./reveal";
import { Term } from "./term";

/** 0.9862 → "98.6¢": what the seller keeps of every dollar. */
const cents = (k: number) => `${(Math.min(k, 1) * 100).toFixed(1)}¢`;

const coins = (n: number) => new Intl.NumberFormat("en-US", { notation: "compact", compactDisplay: "long", maximumSignificantDigits: 2 }).format(n);

/**
 * One dollar of the token's paper value, and how much of it a quote paid back. The red is what the sale lost; the tick
 * is the 95¢ line every Real Depth is held to. Full scale, 0 to $1: nothing is zoomed.
 */
function DollarBar({ kept, i, paper = false }: { kept: number; i: number; paper?: boolean }) {
  const k = Math.max(0, Math.min(1, kept));
  return (
    <div className="mt-5" aria-hidden="true">
      <div className="relative h-5">
        <span className="ledger absolute bottom-1 -translate-x-1/2 text-caption text-ink" style={{ left: "95%" }}>
          95¢
        </span>
      </div>
      <div className="relative h-4 rounded-[3px] bg-dry">
        <div
          className={`rv-bar absolute inset-y-0 left-0 rounded-l-[3px] ${k >= 1 ? "rounded-r-[3px]" : ""} ${paper ? "bg-ink" : k >= 0.95 ? "bg-deep" : "bg-shallow"}`}
          style={{ width: `${k * 100}%`, "--i": i, "--after": "150ms" } as React.CSSProperties}
        />
        <span className="absolute -inset-y-1.5 w-[2px] -translate-x-1/2 bg-ink" style={{ left: "95%" }} />
      </div>
      <div className="ledger mt-1.5 flex justify-between text-caption text-muted">
        <span>0¢</span>
        <span>$1</span>
      </div>
    </div>
  );
}

/** How one token gets its Real Depth: three questions, each answered by a stored number. */
export function HowItWorks({ w }: { w: Walkthrough }) {
  const { t, pass, fail } = w;
  const sym = t.symbol;
  const steps = [
    {
      q: "What is it worth on paper?",
      a: usd(t.marketCapUsd),
      body: (
        <>
          Its <Term k="market cap" />: {price(t.priceUsd)} a coin, times about {coins(t.marketCapUsd / t.priceUsd)} coins. On paper, every
          dollar of it is a dollar.
        </>
      ),
      bar: <DollarBar kept={1} i={0} paper />,
      verdict: null,
    },
    {
      q: `Sell ${usd(pass.usd)} of it, right now?`,
      a: `${usdExact(pass.outUsdc)} back`,
      body: (
        <>
          A live <Term k="jupiter" /> <Term k="quote">quote</Term> says buyers pay {usdExact(pass.outUsdc)} in <Term k="usdc">USDC</Term>.
          That is {cents(pass.kept)} of every dollar.
        </>
      ),
      bar: <DollarBar kept={pass.kept} i={1} />,
      verdict: { ok: true, text: `${cents(pass.kept)}: above the 95¢ line` },
    },
    {
      q: `And ${usd(fail.usd)}?`,
      a: `${usdExact(fail.outUsdc)} back`,
      body: (
        <>
          {fail.usd === pass.usd * 2 ? "Twice the sale" : `${fail.usd / pass.usd} times the sale`}, and the buyers run thin: the quote
          pays {cents(fail.kept)} of every dollar. The rest is lost as the sale pushes the price down through the{" "}
          <Term k="pool">pools</Term>.
        </>
      ),
      bar: <DollarBar kept={fail.kept} i={2} />,
      verdict: { ok: false, text: `${cents(fail.kept)}: below the line` },
    },
  ];

  return (
    <section aria-labelledby="how-h" className="mt-16">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <h2 id="how-h" className="font-display text-h2 font-[380]">
          How a token is measured
        </h2>
        <p className="max-w-[52ch] text-small text-muted">
          Three questions, asked of <Untrusted text={sym} /> in this snapshot. Every token is measured the same way, on sales from $1k to
          $50M, four times a day. Every number below is a stored quote.
        </p>
      </div>
      <Reveal>
        <ol className="relative mt-6 grid gap-4 lg:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.q} className="relative flex flex-col rounded-card border border-line bg-surface p-5 sm:p-6">
              <div className="flex items-baseline gap-3">
                <span className="font-display text-h2 font-[380] leading-none text-accent" aria-hidden="true">
                  {i + 1}
                </span>
                <h3 className="font-display text-title font-[380] leading-snug">{s.q}</h3>
              </div>
              <p className="ledger mt-4 text-title font-medium text-ink">{s.a}</p>
              {s.bar}
              <p className="mt-4 text-small text-muted">{s.body}</p>
              {s.verdict && (
                <p className={`mt-auto pt-4 text-small font-medium ${s.verdict.ok ? "text-deep" : "text-dry"}`}>
                  <span aria-hidden="true">{s.verdict.ok ? "✓ " : "✗ "}</span>
                  {s.verdict.text}
                </p>
              )}
              {/* The thread from one question to the next. */}
              {i < steps.length - 1 && (
                <span aria-hidden="true" className="absolute -right-4 top-10 z-10 hidden h-px w-4 bg-line-strong lg:block" />
              )}
            </li>
          ))}
        </ol>
      </Reveal>
      <div className="mt-4 flex flex-wrap items-baseline gap-x-6 gap-y-2 rounded-card border border-deep/40 bg-water-1 px-5 py-4 sm:px-6">
        <p className="font-display text-title font-[380]">
          So <Untrusted text={sym} />
          &apos;s <Term k="real depth">Real Depth</Term> is <span className="ledger font-medium text-deep">{usd(pass.usd)}</span>: the
          biggest sale that still paid 95¢.
        </p>
        <p className="text-small text-muted">
          {pct(depthRatio(t))} of its {usd(t.marketCapUsd)} on paper.{" "}
          <Link href={`/token/${t.id}`} className="link">
            Every <Untrusted text={sym} /> quote
          </Link>
        </p>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------------------------------------------------ */

export interface WaterRow {
  id: string;
  symbol: string;
  /** Above the waterline: what it's worth on paper (market cap, or pool reserves). */
  above: number;
  /** Below: the biggest single sale that kept 95¢; null if not even $1k did. */
  below: number | null;
}

/** A log scale for one side of the line: the smallest value gets a short bar (half of it is the floor), the largest the full height. */
function sideScale(values: number[], px: number) {
  const pos = values.filter((v) => v > 0);
  if (pos.length === 0) return () => 0;
  const lo = Math.log10(Math.min(...pos) / 2);
  const hi = Math.log10(Math.max(...pos));
  return (v: number | null) => (v && v > 0 ? ((Math.log10(v) - lo) / Math.max(hi - lo, 1e-9)) * px : 0);
}

/**
 * The waterline: every index token as one bar, biggest on paper first. Above the line, what it is worth on paper;
 * below, the biggest single sale that keeps 95¢. Each side has its own log scale (its longest bar is its largest
 * value), so the picture compares tokens with each other: a tall bar over a short root is big but shallow. The tokens
 * a card talks about are drawn in ink and deep blue, and named with their numbers.
 */
export function Waterline({ rows, hi, label }: { rows: WaterRow[]; hi: string[]; label: { above: string; below: string } }) {
  const W = 320;
  const UP = 64;
  const DOWN = 52;
  const top = 18;
  const wl = top + UP;
  const H = wl + DOWN + 16;
  const up = sideScale(rows.map((r) => r.above), UP);
  const down = sideScale(rows.map((r) => r.below ?? 0), DOWN);
  const pitch = W / rows.length;
  const bw = Math.max(1.5, pitch * 0.62);
  const on = new Set(hi);

  return (
    <div className="mt-4" aria-hidden="true">
      <p className="ledger text-caption text-muted">{label.above}</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 h-auto w-full overflow-visible">
        <rect x={0} y={wl} width={W} height={H - wl} fill="var(--color-water-1)" />
        {rows.map((r, i) => {
          const x = i * pitch + (pitch - bw) / 2;
          const u = up(r.above);
          const d = down(r.below);
          const lit = on.has(r.id);
          const style = { "--i": i } as React.CSSProperties;
          return (
            <g key={r.id}>
              {u > 0 && (
                <rect className="rv-rise up" style={style} x={x} y={wl - u} width={bw} height={u} fill={lit ? "var(--color-ink)" : "var(--color-line)"} />
              )}
              {r.below ? (
                <rect className="rv-rise down" style={style} x={x} y={wl} width={bw} height={d} fill={lit ? "var(--color-deep)" : "var(--color-water-3)"} />
              ) : (
                <circle cx={x + bw / 2} cy={wl + 4} r={lit ? 2.6 : Math.min(2, bw / 2 + 0.3)} fill="var(--color-dry)" opacity={lit ? 1 : 0.6} />
              )}
            </g>
          );
        })}
        <line x1={0} x2={W} y1={wl} y2={wl} stroke="var(--color-ink)" strokeWidth={1.25} />
        {rows.map((r, i) => {
          if (!on.has(r.id)) return null;
          const cx = i * pitch + pitch / 2;
          const anchor = cx < 60 ? "start" : cx > W - 60 ? "end" : "middle";
          const lx = anchor === "start" ? cx - bw / 2 : anchor === "end" ? cx + bw / 2 : cx;
          const sym = r.symbol.length > 10 ? `${r.symbol.slice(0, 9)}…` : r.symbol;
          return (
            <g key={`l${r.id}`} className="rv-fade" style={{ "--fade-delay": "700ms" } as React.CSSProperties}>
              <text x={lx} y={wl - up(r.above) - 5} textAnchor={anchor} fontSize={10.5} className="ledger" fill="var(--color-ink)">
                <tspan fontWeight={600}>{sym}</tspan> {usd(r.above)}
              </text>
              <text
                x={lx}
                y={wl + (r.below ? down(r.below) : 6) + 12}
                textAnchor={anchor}
                fontSize={10.5}
                fontWeight={600}
                className="ledger"
                fill={r.below ? "var(--color-deep)" : "var(--color-dry)"}
              >
                {r.below ? usd(r.below) : "not even $1k"}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="ledger mt-1 text-caption text-deep">{label.below}</p>
    </div>
  );
}

/** A finding, told as a headline with its picture underneath. The whole card links to the quotes behind it. */
export function Surprise({
  href,
  kicker,
  headline,
  children,
  picture,
}: {
  href: string;
  kicker: string;
  headline: React.ReactNode;
  children: React.ReactNode;
  picture: React.ReactNode;
}) {
  return (
    <Link href={href} className="group flex flex-col rounded-card border border-line bg-surface p-5 transition-colors hover:border-line-strong sm:p-6">
      <p className="text-caption font-medium uppercase tracking-[0.08em] text-accent">{kicker}</p>
      <p className="mt-2 font-display text-title font-[380] leading-snug text-ink">{headline}</p>
      {picture}
      <p className="mt-4 text-small text-muted">{children}</p>
      <p className="mt-auto pt-4 text-small font-medium text-ink group-hover:text-accent">
        See the quotes <span aria-hidden="true">→</span>
      </p>
    </Link>
  );
}

/** Rows for the waterline, biggest market cap first. */
export function capRows(tokens: TokenSnapshot[]): WaterRow[] {
  return [...tokens]
    .sort((a, b) => b.marketCapUsd - a.marketCapUsd)
    .map((t) => ({ id: t.id, symbol: t.symbol, above: t.marketCapUsd, below: t.depth.d5 }));
}
