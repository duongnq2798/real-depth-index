import Link from "next/link";
import type { Paragraph } from "@/lib/notes";
import { Untrusted } from "./marks";

/** A note's paragraphs: the code's words around numbers from the files, with every token linked to its soundings. */
export function NoteBody({ paragraphs, className = "" }: { paragraphs: Paragraph[]; className?: string }) {
  return (
    <div className={`space-y-4 ${className}`}>
      {paragraphs.map((p, i) => (
        <p key={i}>
          {p.map((part, j) =>
            typeof part === "string" ? (
              <span key={j}>{part}</span>
            ) : (
              <Link key={j} href={`/token/${part.id}`} className="link ledger">
                <Untrusted text={part.symbol} max={12} />
              </Link>
            ),
          )}
        </p>
      ))}
    </div>
  );
}
