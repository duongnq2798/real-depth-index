import Link from "next/link";
import { Logo } from "@/components/marks";
import { NextSounding } from "@/components/next-sounding";
import { TokenSearch } from "@/components/token-search";
import { latest } from "@/lib/data";
import { utc } from "@/lib/format";
import { searchRows } from "@/lib/search";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  const s = latest();
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-10 rounded bg-surface px-3 py-2">
        Skip to content
      </a>
      <div className="border-b border-line bg-surface">
        <p className="ledger mx-auto flex h-7 max-w-6xl items-center gap-2 overflow-hidden whitespace-nowrap px-4 text-caption text-muted sm:px-6">
          <span className="hidden sm:inline">
            Every depth is a live Jupiter quote · market caps from CoinGecko · sounded {utc(s.finishedAt)}
            <NextSounding last={s.finishedAt} />
          </span>
          <span className="truncate sm:hidden">Sounded {utc(s.finishedAt)}</span>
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
        <nav aria-label="Main" className="flex items-center gap-4 text-small text-muted sm:gap-5">
          <TokenSearch rows={searchRows(s)} />
          <Link href="/how-it-works" className="hover:text-ink">
            <span className="sm:hidden">How</span>
            <span className="hidden sm:inline">How it works</span>
          </Link>
          <Link href="/notes" className="hover:text-ink">
            Notes
          </Link>
          <Link href="/method" className="hover:text-ink">
            Method
          </Link>
          <Link href="/data" className="hidden hover:text-ink sm:inline">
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
    </>
  );
}
