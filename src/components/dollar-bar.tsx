/** 0.9862 → "98.6¢": what the seller keeps of every dollar. */
export const cents = (k: number) => `${(Math.min(k, 1) * 100).toFixed(1)}¢`;


/**
 * One dollar of the token's paper value, and how much of it a quote paid back. The red is what the sale lost; the tick
 * is the 95¢ line every Real Depth is held to. Full scale, 0 to $1: nothing is zoomed.
 */
export function DollarBar({ kept, i, paper = false, live = false }: { kept: number; i: number; paper?: boolean; live?: boolean }) {
  const k = Math.max(0, Math.min(1, kept));
  return (
    <div className="mt-5" aria-hidden="true">
      <div className="relative h-5">
        <span className="ledger absolute bottom-1 -translate-x-1/2 text-caption text-ink" style={{ left: "95%" }}>
          95¢
        </span>
      </div>
      <div className="relative h-4 rounded-[3px] bg-dry">
        {live ? (
          // The reader's own choice: the fill slides to the new quote instead of replaying the reveal.
          <div
            className={`absolute inset-0 origin-left rounded-[3px] motion-safe:transition-[transform,background-color] motion-safe:duration-500 motion-safe:ease-[cubic-bezier(0.16,1,0.3,1)] ${k >= 0.95 ? "bg-deep" : "bg-shallow"}`}
            style={{ transform: `scaleX(${k})` }}
          />
        ) : (
          <div
            className={`rv-bar absolute inset-y-0 left-0 rounded-l-[3px] ${k >= 1 ? "rounded-r-[3px]" : ""} ${paper ? "bg-ink" : k >= 0.95 ? "bg-deep" : "bg-shallow"}`}
            style={{ width: `${k * 100}%`, "--i": i, "--after": "150ms" } as React.CSSProperties}
          />
        )}
        <span className="absolute -inset-y-1.5 w-[2px] -translate-x-1/2 bg-ink" style={{ left: "95%" }} />
      </div>
      <div className="ledger mt-1.5 flex justify-between text-caption text-muted">
        <span>0¢</span>
        <span>$1</span>
      </div>
    </div>
  );
}
