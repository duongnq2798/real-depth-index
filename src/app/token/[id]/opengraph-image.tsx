import { allTokens, latest } from "@/lib/data";
import { depthRatio } from "@/lib/depth";
import { day, pct, usd } from "@/lib/format";
import { OG_SIZE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "A token's Real Depth: the largest single sale that keeps 95%, from live Jupiter quotes";

export function generateStaticParams() {
  return allTokens().map((t) => ({ id: t.id }));
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = latest();
  const t = allTokens(s).find((x) => x.id === id);
  if (!t) return ogImage({ eyebrow: "Real Depth Index", headline: "Token not in this snapshot.", sub: "" });
  const verdict = t.problem?.kind === "no-route"
    ? "Jupiter finds no route to sell it for USDC."
    : t.depth.d5
      ? `One sale of ${usd(t.depth.d5)} keeps 95%.`
      : "Not even a $1,000 sale keeps 95%.";
  return ogImage({
    eyebrow: `Real Depth Index · ${day(s.date)}`,
    headline: `${t.symbol.slice(0, 12)}: ${usd(t.marketCapUsd)} on paper. ${verdict}`,
    sub: t.depth.d5 ? `That is ${pct(depthRatio(t))} of its market cap. Bars: share each quoted sale kept, $1k upward.` : "Bars: share each quoted sale kept, from $1k upward.",
    ladder: [...t.soundings].sort((a, b) => a.usd - b.usd),
  });
}
