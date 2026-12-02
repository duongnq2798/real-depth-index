import Link from "next/link";
import { band, depthRatio, ranks } from "@/lib/depth";
import { pct, usd } from "@/lib/format";
import type { TokenSnapshot } from "@/lib/types";
import { Arrow, BAND_COLOR, BandGlyph, Untrusted } from "./marks";

/** Ranked by Real Depth at 5%. Desktop gets the full table; phones get one line per token. */
export function DepthTable({ tokens }: { tokens: TokenSnapshot[] }) {
  const r = ranks(tokens);
  const rows = [...tokens].sort((a, b) => r.get(a.id)!.depth - r.get(b.id)!.depth);
  return (
    <>
      <div className="hidden md:block">
        <table className="w-full border-collapse text-small">
          <caption className="sr-only">Tokens ranked by Real Depth at 5%, with market cap and depth at 2%, 5% and 10% loss</caption>
          <thead>
            <tr className="border-b border-line-strong text-left text-caption text-muted">
              <th scope="col" className="py-2 pr-3 font-normal">Depth rank</th>
              <th scope="col" className="py-2 pr-3 font-normal">Token</th>
              <th scope="col" className="py-2 pr-3 text-right font-normal">Market cap</th>
              <th scope="col" className="py-2 pr-3 text-right font-normal">
                Real Depth
                <br />
                at 2%
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium text-ink">
                Real Depth
                <br />
                at 5%
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-normal">
                Real Depth
                <br />
                at 10%
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-normal">
                Share of
                <br />
                market cap
              </th>
              <th scope="col" className="py-2 text-right font-normal">
                Market-cap
                <br />
                rank
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => {
              const rk = r.get(t.id)!;
              const b = band(depthRatio(t), t.depth.d5);
              const move = rk.cap - rk.depth;
              return (
                <tr key={t.id} className="border-b border-line hover:bg-surface">
                  <td className="ledger py-2.5 pr-3 text-muted">{rk.depth}</td>
                  <th scope="row" className="py-2.5 pr-3 text-left font-normal">
                    <Link href={`/token/${t.id}`} className="group inline-flex items-baseline gap-2">
                      <span className="ledger font-medium text-ink group-hover:text-accent group-hover:underline">
                        <Untrusted text={t.symbol} max={12} />
                      </span>
                      <span className="text-caption text-muted">
                        <Untrusted text={t.name} max={22} />
                      </span>
                    </Link>
                  </th>
                  <td className="ledger py-2.5 pr-3 text-right">{usd(t.marketCapUsd)}</td>
                  <td className="ledger py-2.5 pr-3 text-right text-muted">{t.depth.d2 ? usd(t.depth.d2) : "none"}</td>
                  <td className="ledger py-2.5 pr-3 text-right font-medium" style={{ color: BAND_COLOR[b] }}>
                    <span className="inline-flex items-center gap-1.5">
                      <BandGlyph band={b} size={10} />
                      {t.depth.d5 ? usd(t.depth.d5) : "none"}
                    </span>
                  </td>
                  <td className="ledger py-2.5 pr-3 text-right text-muted">{t.depth.d10 ? usd(t.depth.d10) : "none"}</td>
                  <td className="ledger py-2.5 pr-3 text-right">{pct(depthRatio(t))}</td>
                  <td className="ledger py-2.5 text-right text-muted">
                    <span className="inline-flex items-center justify-end gap-1">
                      {rk.cap}
                      <Move move={move} />
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ol className="divide-y divide-line border-y border-line md:hidden">
        {rows.map((t) => {
          const rk = r.get(t.id)!;
          const b = band(depthRatio(t), t.depth.d5);
          return (
            <li key={t.id}>
              <Link href={`/token/${t.id}`} className="grid grid-cols-[2rem_1fr_auto] items-baseline gap-x-2 py-3">
                <span className="ledger text-caption text-muted">{rk.depth}</span>
                <span className="min-w-0">
                  <span className="ledger font-medium text-ink">
                    <Untrusted text={t.symbol} max={12} />
                  </span>
                  <span className="mt-0.5 block text-caption text-muted">
                    {usd(t.marketCapUsd)} market cap · {pct(depthRatio(t))} of it
                  </span>
                </span>
                <span className="ledger inline-flex items-center gap-1.5 text-small font-medium" style={{ color: BAND_COLOR[b] }}>
                  <BandGlyph band={b} size={10} />
                  {t.depth.d5 ? usd(t.depth.d5) : "none"}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </>
  );
}

function Move({ move }: { move: number }) {
  if (move === 0) return <span className="sr-only">(same as depth rank)</span>;
  const up = move > 0;
  return (
    <span className={`inline-flex items-center ${up ? "text-moderate" : "text-dry"}`} title={`${Math.abs(move)} places ${up ? "higher" : "lower"} by Real Depth`}>
      <Arrow dir={up ? "up" : "down"} />
      <span className="sr-only">{`, ${Math.abs(move)} places ${up ? "higher" : "lower"} by Real Depth`}</span>
      <span aria-hidden="true">{Math.abs(move)}</span>
    </span>
  );
}
