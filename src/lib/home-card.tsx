import { ImageResponse } from "next/og";
import { OG_SIZE } from "./og.tsx";
import { ogFonts } from "./og-fonts.ts";
import { realSquare, type HomeCard } from "./share-card.ts";

/** Brand tokens from globals.css (contrast pairs checked in palette.test.ts). */
const C = {
  paper: "#f3efe4",
  sunk: "#e9e3d4",
  ink: "#0f1a2a",
  muted: "#505a66",
  accent: "#8c1d55",
};

const HOST = "real-depth-index.vercel.app";
/** Outer side of the market-cap square, px. The Real Depth square is drawn against its inside at true area. */
const BIG = 316;
const BORDER = 3;
const INNER = BIG - 2 * BORDER;
/** Diameter of the ring that marks where the tiny square is, so it can be found at feed size. */
const RING = 34;
/** Inset of that ring from the square's inside bottom-left corner. */
const RING_AT = 16;
/** Lifts the square so its bottom edge sits on the supporting line's baseline (28 px Plex Sans, line height 1.3). */
const FLOOR_LIFT = 7;

/** The home share card: one idea, paper value against what one sale actually raises, drawn as two areas to scale. */
export async function homeCardImage(card: HomeCard) {
  const live = card.kind === "live" ? card : null;
  const small = live ? realSquare(live.realSide, INNER) : null;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.paper, padding: 60, color: C.ink, fontFamily: "Plex Sans", position: "relative" }}>
        {/* An accent edge, so the cream card still has a border in a white feed. */}
        <div style={{ position: "absolute", left: 0, top: 0, width: 1200, height: 6, background: C.accent }} />

        <div style={{ display: "flex", alignItems: "center", gap: 16, fontFamily: "Plex Mono", fontWeight: 500, fontSize: 22, letterSpacing: 3 }}>
          <Mark />
          REAL DEPTH INDEX
        </div>

        <div style={{ display: "flex", flex: 1, alignItems: "flex-end", justifyContent: "space-between", paddingBottom: 26 }}>
          {live ? (
            <div style={{ display: "flex", flexDirection: "column" }}>
              <Figure value={live.paper} words="on paper." color={C.ink} />
              <Figure value={live.real} words="real." color={C.accent} top={16} />
              <Sub>{`Solana's ${live.tokens} largest tokens, one sale each, max 5% loss.`}</Sub>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontFamily: "Newsreader", fontWeight: 500, fontSize: 112, lineHeight: 1.08, letterSpacing: -3 }}>On paper.</div>
              <div style={{ display: "flex", fontFamily: "Newsreader", fontWeight: 500, fontSize: 112, lineHeight: 1.08, letterSpacing: -3, color: C.accent }}>
                To a seller.
              </div>
              <Sub>{"Solana's largest tokens, sounded every six hours."}</Sub>
            </div>
          )}

          {/* Market cap as an outlined area; one sale each as the only solid, at true area, on the same floor line as the text. */}
          <div style={{ display: "flex", position: "relative", width: BIG, height: BIG, marginBottom: FLOOR_LIFT, border: `${BORDER}px solid ${C.ink}`, background: C.sunk }}>
            {small ? (
              <>
                {small.toScale && (
                  <div style={{ position: "absolute", left: 20, top: 18, display: "flex", fontFamily: "Plex Mono", fontSize: 20, color: C.muted, letterSpacing: 1 }}>
                    AREAS TO SCALE
                  </div>
                )}
                <div style={{ position: "absolute", left: RING_AT + RING / 2 - small.px / 2, bottom: RING_AT + RING / 2 - small.px / 2, width: small.px, height: small.px, background: C.accent }} />
                <div
                  style={{
                    position: "absolute",
                    left: RING_AT,
                    bottom: RING_AT,
                    width: RING,
                    height: RING,
                    borderRadius: RING / 2,
                    border: `2px solid ${C.accent}`,
                  }}
                />
              </>
            ) : (
              /* No data: the brand's sounding line dropping to its lead. Symbolic only, no implied proportion. */
              <>
                <div style={{ position: "absolute", left: INNER / 2 - 2, top: 0, width: 4, height: 150, background: C.ink }} />
                <div style={{ position: "absolute", left: INNER / 2 - 18, top: 146, width: 36, height: 28, background: C.accent }} />
              </>
            )}
          </div>
        </div>

        <div style={{ display: "flex", fontFamily: "Plex Mono", fontSize: 20, color: C.muted, letterSpacing: 1 }}>
          {live ? `${live.sounded}  ·  ${HOST}  ·  Data by CoinGecko API` : `${HOST}  ·  Data by CoinGecko API`}
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: await ogFonts() },
  );
}

function Figure({ value, words, color, top = 0 }: { value: string; words: string; color: string; top?: number }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 20, color, height: 138, marginTop: top }}>
      <div style={{ display: "flex", fontFamily: "Newsreader", fontWeight: 500, fontSize: 150, lineHeight: 1, letterSpacing: -3 }}>{value}</div>
      <div style={{ display: "flex", fontFamily: "Newsreader", fontWeight: 400, fontSize: 52, lineHeight: 1, marginBottom: 22 }}>{words}</div>
    </div>
  );
}

function Sub({ children }: { children: string }) {
  return <div style={{ display: "flex", marginTop: 28, fontSize: 28, color: C.muted, maxWidth: 720, lineHeight: 1.3 }}>{children}</div>;
}

/** The site's mark: a sounding line dropping to its lead. */
function Mark() {
  return (
    <div style={{ display: "flex", width: 26, height: 26, borderTop: `3px solid ${C.ink}`, position: "relative" }}>
      <div style={{ position: "absolute", left: 12, top: 0, width: 2, height: 16, background: C.ink }} />
      <div style={{ position: "absolute", left: 7, top: 15, width: 12, height: 9, background: C.accent }} />
    </div>
  );
}
