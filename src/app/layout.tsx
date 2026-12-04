import type { Metadata } from "next";
import "@fontsource-variable/newsreader/opsz.css";
import "@fontsource-variable/newsreader/opsz-italic.css";
import "@fontsource-variable/ibm-plex-sans/wght.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import localFont from "next/font/local";
import "./globals.css";
import { SITE } from "@/lib/site";

/*
 * The Latin files of the three faces, served by next/font: preloaded in the head and paired with a metric-matched
 * fallback, so the headline is set in its final shape from the first paint instead of reflowing when the webfont
 * arrives. They keep font-display: swap: "optional" left whole first views in Times and Arial when the file came a
 * moment after the first layout. The mono face's fallback is Courier New (same 0.6em advance) in globals.css, not
 * an Arial stretched to its width. The Fontsource stylesheets above stay in each stack, for the other subsets.
 */
const display = localFont({
  src: "../../node_modules/@fontsource-variable/newsreader/files/newsreader-latin-opsz-normal.woff2",
  weight: "200 800",
  variable: "--font-newsreader",
  adjustFontFallback: "Times New Roman",
});
const sans = localFont({
  src: "../../node_modules/@fontsource-variable/ibm-plex-sans/files/ibm-plex-sans-latin-wght-normal.woff2",
  weight: "100 700",
  variable: "--font-plex-sans",
});
const mono = localFont({
  src: "../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2",
  weight: "400",
  variable: "--font-plex-mono",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Real Depth Index: what Solana tokens are worth to a seller", template: "%s · Real Depth Index" },
  description:
    "Market cap is what a token is worth on paper. Real Depth is what one sale can actually take. An index of Solana's 50 largest native tokens, sounded every six hours with live Jupiter quotes against CoinGecko prices.",
};

/** The document shell. The site's header and footer live in (site)/layout.tsx; embeds have none. */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`h-full ${display.variable} ${sans.variable} ${mono.variable}`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
