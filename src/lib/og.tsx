import { ImageResponse } from "next/og";
import type { Sounding } from "./types.ts";

/** Share images: 1200×630, built at build time from the same snapshot as the page. Flexbox only (Satori). */
export const OG_SIZE = { width: 1200, height: 630 };

const C = {
  paper: "#f3efe4",
  surface: "#fbf9f3",
  ink: "#0f1a2a",
  muted: "#505a66",
  accent: "#8c1d55",
  deep: "#1c4f7c",
  shallow: "#8a5a00",
  dry: "#a3283a",
  line: "#ddd5c3",
  sunk: "#e9e3d4",
};

export function ogImage({ eyebrow, headline, sub, ladder }: { eyebrow: string; headline: string; sub: string; ladder?: Sounding[] }) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.paper, padding: "56px 64px", color: C.ink }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 22, color: C.muted, letterSpacing: 2 }}>
          <div style={{ display: "flex", width: 22, height: 22, borderTop: `3px solid ${C.ink}`, position: "relative" }}>
            <div style={{ position: "absolute", left: 10, top: 0, width: 2, height: 14, background: C.ink }} />
            <div style={{ position: "absolute", left: 6, top: 13, width: 10, height: 8, background: C.accent }} />
          </div>
          {eyebrow.toUpperCase()}
        </div>
        <div style={{ display: "flex", marginTop: 30, fontSize: headline.length > 90 ? 52 : 62, lineHeight: 1.1, letterSpacing: -1, maxWidth: 1060 }}>
          {headline}
        </div>
        <div style={{ display: "flex", marginTop: 22, fontSize: 26, color: C.muted, maxWidth: 1000 }}>{sub}</div>
        {ladder && ladder.length > 0 && (
          <div style={{ display: "flex", alignItems: "flex-end", gap: 8, marginTop: 28, height: 92 }}>
            {ladder.map((s) => {
              const k = Math.max(0, Math.min(1, (s.kept - 0.8) / 0.2));
              const color = s.kept >= 0.95 ? C.deep : s.kept >= 0.9 ? C.shallow : C.dry;
              return (
                <div key={s.usd} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 64 }}>
                  <div style={{ display: "flex", width: 40, height: 64, background: C.sunk, alignItems: "flex-end" }}>
                    <div style={{ display: "flex", width: 40, height: Math.max(2, Math.round(64 * k)), background: color }} />
                  </div>
                  <div style={{ display: "flex", fontSize: 15, color: C.muted, marginTop: 6 }}>{label(s.usd)}</div>
                </div>
              );
            })}
          </div>
        )}
        <div style={{ display: "flex", marginTop: "auto", justifyContent: "space-between", fontSize: 20, color: C.muted, borderTop: `1px solid ${C.line}`, paddingTop: 18 }}>
          <span>Real Depth Index</span>
          <span>Data by CoinGecko API · sell quotes by Jupiter</span>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}

const label = (v: number) => (v >= 1e6 ? `$${v / 1e6}M` : `$${v / 1e3}k`);
