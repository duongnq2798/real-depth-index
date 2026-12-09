/** The site's own address: the production domain on Vercel, localhost otherwise. */
export const SITE = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : `http://localhost:${process.env.PORT ?? 3000}`;

/** The token card's size when embedded. */
export const EMBED = { width: 380, height: 236 } as const;

export function embedCode(id: string, symbol: string): string {
  return `<iframe src="${SITE}/embed/${id}" title="${symbol.replace(/[<>"&]/g, "")} Real Depth, from the Real Depth Index" width="${EMBED.width}" height="${EMBED.height}" style="border:0;max-width:100%" loading="lazy"></iframe>`;
}

/** The public repository: code, workflow runs and every snapshot file. */
export const REPO = "https://github.com/duongnq2798/real-depth-index";
