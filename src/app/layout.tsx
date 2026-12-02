import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/newsreader/opsz.css";
import "@fontsource-variable/newsreader/opsz-italic.css";
import "@fontsource-variable/ibm-plex-sans/wght.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "./globals.css";
import { Logo } from "@/components/marks";
import { latest } from "@/lib/data";
import { utc } from "@/lib/format";

const SITE = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : `http://localhost:${process.env.PORT ?? 3000}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Real Depth Index: what Solana tokens are worth to a seller", template: "%s · Real Depth Index" },
  description:
    "Market cap is what a token is worth on paper. Real Depth is what one sale can actually take. A daily index of Solana's 50 largest native tokens, measured with live Jupiter quotes against CoinGecko prices.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const s = latest();
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-10 rounded bg-surface px-3 py-2">
          Skip to content
        </a>
        <div className="border-b border-line bg-surface">
          <p className="ledger mx-auto flex h-7 max-w-6xl items-center gap-2 overflow-hidden whitespace-nowrap px-4 text-caption text-muted sm:px-6">
            <span className="hidden sm:inline">
              Every depth is a live Jupiter quote · market caps from CoinGecko · sounded {utc(s.finishedAt)}
            </span>
            <span className="truncate sm:hidden">Jupiter quotes · CoinGecko · {s.date}</span>
            <Link href="/method" className="ml-auto shrink-0 text-accent underline underline-offset-2">
              Method
            </Link>
          </p>
        </div>
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 text-ink" aria-label="Real Depth Index home">
            <Logo />
            <span className="whitespace-nowrap font-display text-title leading-none">Real Depth</span>
          </Link>
          <nav aria-label="Main" className="flex items-center gap-5 text-small text-muted">
            <Link href="/method" className="hover:text-ink">
              Method
            </Link>
            <Link href="/data" className="hover:text-ink">
              Data
            </Link>
          </nav>
        </header>
        <main id="main" className="flex-1">
          {children}
        </main>
        <footer className="mt-24 border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-small text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p>
              Data by{" "}
              <a className="link" href="https://www.coingecko.com/en/api?utm_source=real-depth-index&utm_medium=referral" target="_blank" rel="noopener noreferrer">
                CoinGecko API
              </a>
              {" · "}Sell quotes by{" "}
              <a className="link" href="https://jup.ag" target="_blank" rel="noopener noreferrer">
                Jupiter
              </a>
              {" · "}Every snapshot is a public file:{" "}
              <Link className="link" href="/data">
                download
              </Link>
            </p>
            <p>No trackers · No cookies · Not financial advice</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
