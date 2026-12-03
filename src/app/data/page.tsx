import type { Metadata } from "next";
import { fileSize, latest, snapshotIndex } from "@/lib/data";
import { slotLabel, usd } from "@/lib/format";

export const metadata: Metadata = {
  title: "Data",
  description: "Every Real Depth snapshot as JSON and CSV: every quote, every exclusion, free to download.",
};

const kb = (n: number) => `${Math.max(1, Math.round(n / 1024))} kB`;

const CSV_COLUMNS: Array<[string, string]> = [
  ["date", "Snapshot date (UTC)"],
  ["slot", "Six-hour UTC slot the snapshot ran in, YYYY-MM-DDTHH"],
  ["id, symbol, name", "CoinGecko coin id, symbol and name"],
  ["mint", "Solana mint address"],
  ["sector", "Short label from CoinGecko categories"],
  ["multichain", "true when the token also has contracts on other chains"],
  ["market_cap_usd, price_usd", "From CoinGecko /coins/markets"],
  ["real_depth_2pct_usd, _5pct_, _10pct_", "Largest quoted sale keeping 98%, 95%, 90%; empty when none"],
  ["depth_ratio_5pct", "Real Depth at 5% ÷ market cap"],
  ["capped", "true when even the largest ladder size kept 90%"],
  ["problem", "no-route or error; empty when the token was sounded"],
  ["pool_reserve_usd, volume_24h_usd", "From CoinGecko onchain /networks/solana/tokens/multi: USD held in the token's pools (both sides) and 24h volume"],
  ["holders, top10_holders_pct, gt_score", "From CoinGecko onchain /networks/solana/tokens/{mint}/info"],
];

export default function DataPage() {
  const s = latest();
  const index = [...snapshotIndex()].reverse();
  const files: Array<{ href: string; name: string; what: string }> = [
    { href: "/data/latest.json", name: "latest.json", what: "The newest snapshot: every token, every quote, every exclusion, the method." },
    { href: "/data/latest.csv", name: "latest.csv", what: "One row per index token, for spreadsheets." },
    { href: "/data/index.json", name: "index.json", what: "One line per snapshot: slot, file, totals." },
  ];

  return (
    <article className="mx-auto max-w-3xl px-4 sm:px-6">
      <p className="ledger pt-6 text-caption uppercase tracking-[0.12em] text-muted">Data · free to use with credit</p>
      <h1 className="mt-4 font-display text-h1 font-[380] tracking-[-0.015em]">Take the soundings with you</h1>
      <p className="mt-6 text-lead text-muted">
        Everything on this site is built from these files. Credit: &ldquo;Real Depth Index; data by CoinGecko API, quotes by Jupiter&rdquo;.
      </p>

      <ul className="mt-10 divide-y divide-line border-y border-line">
        {files.map((f) => (
          <li key={f.name} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4">
            <a href={f.href} download className="link ledger text-body">
              {f.name}
            </a>
            <span className="ledger text-caption text-muted">{kb(fileSize(f.name))}</span>
            <p className="w-full text-small text-muted">{f.what}</p>
          </li>
        ))}
      </ul>

      <section className="mt-12">
        <h2 className="font-display text-h2 font-[380]">Every snapshot</h2>
        <table className="mt-5 w-full text-small">
          <caption className="sr-only">Snapshots by six-hour slot with totals</caption>
          <thead>
            <tr className="border-b border-line-strong text-left text-caption text-muted">
              <th scope="col" className="py-2 pr-3 font-normal">Snapshot (UTC slot)</th>
              <th scope="col" className="py-2 pr-3 text-right font-normal">Market cap</th>
              <th scope="col" className="py-2 pr-3 text-right font-normal">Real Depth at 5%</th>
              <th scope="col" className="py-2 text-right font-normal">File</th>
            </tr>
          </thead>
          <tbody>
            {index.map((e) => (
              <tr key={e.slot} className="border-b border-line">
                <td className="py-2.5 pr-3">{slotLabel(e.slot)}</td>
                <td className="ledger py-2.5 pr-3 text-right">{usd(e.marketCapUsd)}</td>
                <td className="ledger py-2.5 pr-3 text-right">{usd(e.depth5Usd)}</td>
                <td className="py-2.5 text-right">
                  <a href={`/data/${e.file}`} download className="link ledger">
                    JSON
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mt-12">
        <h2 className="font-display text-h2 font-[380]">CSV columns</h2>
        <dl className="mt-5 space-y-3 text-small">
          {CSV_COLUMNS.map(([k, v]) => (
            <div key={k} className="grid gap-1 sm:grid-cols-[16rem_1fr] sm:gap-4">
              <dt className="ledger text-ink">{k}</dt>
              <dd className="text-muted">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-6 text-small text-muted">
          The JSON adds each token&apos;s full ladder of quotes (<code className="ledger">soundings</code>), the SOL benchmark, the method and the{" "}
          {s.excluded.length} exclusions with reasons.
        </p>
      </section>
    </article>
  );
}
