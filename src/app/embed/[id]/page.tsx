import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BAND_COLOR, BandBadge, Logo, Untrusted } from "@/components/marks";
import { allTokens, latest } from "@/lib/data";
import { band, depthRatio, LOSSES } from "@/lib/depth";
import { kept, pct, usd, utc } from "@/lib/format";
import { SITE } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return allTokens().map((t) => ({ id: t.id }));
}

export async function generateMetadata({ params }: PageProps<"/embed/[id]">): Promise<Metadata> {
  const { id } = await params;
  const t = allTokens().find((x) => x.id === id);
  return { title: t ? `${t.symbol} card` : "Card", robots: { index: false } };
}

/** The embeddable token card: one token's Real Depth from the newest snapshot, linking back to its soundings. */
export default async function EmbedCard({ params }: PageProps<"/embed/[id]">) {
  const s = latest();
  const { id } = await params;
  const t = allTokens(s).find((x) => x.id === id);
  if (!t) notFound();
  const ratio = depthRatio(t);
  const b = band(ratio, t.depth.d5);
  const rungs = [...t.soundings].sort((a, c) => a.usd - c.usd);
  const href = `${SITE}/token/${t.id}`;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className="m-0 flex h-[236px] w-full max-w-[380px] flex-col rounded-card border border-line-strong bg-surface p-4 text-ink no-underline hover:border-ink"
    >
      <span className="flex items-center justify-between gap-2 text-caption text-muted">
        <span className="inline-flex items-center gap-1.5">
          <Logo size={16} />
          <span className="font-display text-small text-ink">Real Depth</span>
        </span>
        <span className="ledger">{utc(s.finishedAt)}</span>
      </span>
      <span className="mt-3 flex items-baseline justify-between gap-3">
        <span className="ledger text-title font-medium">
          <Untrusted text={t.symbol} max={10} />
        </span>
        <span className="ledger text-small text-muted">{usd(t.marketCapUsd)} on paper</span>
      </span>
      <span className="mt-1 text-small text-muted">One sale that keeps 95%</span>
      <span className="ledger text-title font-medium" style={{ color: BAND_COLOR[b] }}>
        {t.problem?.kind === "no-route" ? "no route" : t.depth.d5 ? usd(t.depth.d5) : "not even $1k"}
        {t.depth.d5 ? <span className="ml-2 text-small font-normal text-muted">{pct(ratio)} of market cap</span> : null}
      </span>
      <span className="mt-2 flex h-8 items-end gap-1" aria-hidden="true">
        {rungs.map((r, i) => (
          <span
            key={r.usd}
            className="rv-col flex-1 rounded-sm"
            style={{
              "--i": i,
              height: `${Math.max(8, Math.min(1, (r.kept - 0.8) / 0.2) * 100)}%`,
              background: r.kept >= 1 - LOSSES.d5 ? "var(--color-deep)" : r.kept >= 1 - LOSSES.d10 ? "var(--color-shallow)" : "var(--color-dry)",
            } as React.CSSProperties}
          />
        ))}
      </span>
      <span className="sr-only">
        Quotes from {usd(rungs[0]?.usd)} up: {rungs.map((r) => `${usd(r.usd)} keeps ${r.noRoute ? "nothing" : kept(r.kept)}`).join(", ")}.
      </span>
      <span className="mt-auto flex items-center justify-between gap-2 pt-2 text-caption text-muted">
        <BandBadge band={b} />
        <span>CoinGecko API · Jupiter</span>
      </span>
    </a>
  );
}
