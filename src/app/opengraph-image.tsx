import { latest } from "@/lib/data";
import { totals } from "@/lib/depth";
import { day, oneIn, pct, usd } from "@/lib/format";
import { OG_SIZE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Real Depth Index: what Solana's largest tokens are worth to a seller";

export default function Image() {
  const s = latest();
  const t = totals(s.tokens);
  return ogImage({
    eyebrow: `Real Depth Index · ${day(s.date)}`,
    headline: `Solana's ${t.tokens} largest tokens are worth ${usd(t.marketCapUsd)} on paper. One sale each, losing at most 5%, raises ${usd(t.depth5Usd)}.`,
    sub: `That is ${pct(t.ratio5)} of their market cap: about $1 in every $${oneIn(t.ratio5)}. Every depth is a live Jupiter quote; market caps from CoinGecko.`,
  });
}
