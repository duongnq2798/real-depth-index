import { latest } from "@/lib/data";
import { homeCardImage } from "@/lib/home-card";
import { OG_SIZE } from "@/lib/og";
import { homeCard, homeCardAlt } from "@/lib/share-card";
import type { Snapshot } from "@/lib/types";

/** The newest snapshot (public/data/latest.json), like the home headline. No snapshot, no numbers. */
function card() {
  let s: Snapshot | null = null;
  try {
    s = latest();
  } catch {
    s = null;
  }
  return homeCard(s);
}

export const size = OG_SIZE;
export const contentType = "image/png";
/** Says what this build's card shows: the live figures and date, or the fallback's words. */
export const alt = homeCardAlt(card());

/** Built with the site from the same snapshot the alt text reads. */
export default async function Image() {
  return homeCardImage(card());
}
