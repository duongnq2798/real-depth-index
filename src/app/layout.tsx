import type { Metadata } from "next";
import "@fontsource-variable/newsreader/opsz.css";
import "@fontsource-variable/newsreader/opsz-italic.css";
import "@fontsource-variable/ibm-plex-sans/wght.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "./globals.css";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Real Depth Index: what Solana tokens are worth to a seller", template: "%s · Real Depth Index" },
  description:
    "Market cap is what a token is worth on paper. Real Depth is what one sale can actually take. An index of Solana's 50 largest native tokens, sounded every six hours with live Jupiter quotes against CoinGecko prices.",
};

/** The document shell. The site's header and footer live in (site)/layout.tsx; embeds have none. */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
