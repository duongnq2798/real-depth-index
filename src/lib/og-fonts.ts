import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** Static OFL cuts of the site's own faces (Satori reads WOFF, not WOFF2, and not variable fonts). Licences sit beside them. */
type OgFont = { name: string; data: Buffer; weight: 400 | 500 | 600; style: "normal" };

const FILES: [string, string, OgFont["weight"]][] = [
  ["Newsreader", "newsreader-latin-400-normal.woff", 400],
  ["Newsreader", "newsreader-latin-500-normal.woff", 500],
  ["Plex Sans", "ibm-plex-sans-latin-400-normal.woff", 400],
  ["Plex Sans", "ibm-plex-sans-latin-600-normal.woff", 600],
  ["Plex Mono", "ibm-plex-mono-latin-400-normal.woff", 400],
  ["Plex Mono", "ibm-plex-mono-latin-500-normal.woff", 500],
];

let fonts: Promise<OgFont[]> | null = null;

export function ogFonts(): Promise<OgFont[]> {
  fonts ??= Promise.all(
    FILES.map(async ([name, file, weight]) => ({
      name,
      data: await readFile(join(process.cwd(), "assets", "fonts", file)),
      weight,
      style: "normal" as const,
    })),
  );
  return fonts;
}
