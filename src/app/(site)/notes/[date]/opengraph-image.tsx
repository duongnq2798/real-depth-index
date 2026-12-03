import { notes } from "@/lib/data";
import { day } from "@/lib/format";
import { plain } from "@/lib/notes";
import { OG_SIZE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "A daily note from the Real Depth Index, written by code from two snapshots";

export function generateStaticParams() {
  return notes().map((n) => ({ date: n.date }));
}

export default async function Image({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  const n = notes().find((x) => x.date === date);
  if (!n) return ogImage({ eyebrow: "Real Depth Index", headline: "No note for this day.", sub: "" });
  const sub = plain(n.paragraphs[0] ?? []);
  return ogImage({
    eyebrow: `Real Depth Index · note for ${day(n.date)}`,
    headline: n.headline,
    sub: sub.length > 190 ? `${sub.slice(0, 187).replace(/\s+\S*$/, "")}…` : sub,
  });
}
