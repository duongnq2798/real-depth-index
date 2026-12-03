import type { Metadata } from "next";
import Link from "next/link";
import { NoteBody } from "@/components/note";
import { notes } from "@/lib/data";
import { day, slotLabel } from "@/lib/format";

export const metadata: Metadata = {
  title: "Daily notes",
  description: "One note a day, written by code from the difference between two snapshots of the Real Depth Index.",
};

export default function NotesPage() {
  const all = notes();
  return (
    <article className="mx-auto max-w-3xl px-4 sm:px-6">
      <p className="ledger pt-6 text-caption uppercase tracking-[0.12em] text-muted">Notes · one a day</p>
      <h1 className="mt-4 font-display text-h1 font-[380] tracking-[-0.015em]">What changed, day by day</h1>
      <p className="mt-6 text-lead text-muted">
        Each note compares the day&apos;s last snapshot with the previous day&apos;s. The code picks the words; every number comes from the files,
        and every token links to its quotes.
      </p>
      <ol className="mt-10 divide-y divide-line border-y border-line">
        {all.map((n) => (
          <li key={n.date} className="py-6">
            <p className="ledger text-caption text-muted">
              {day(n.date)} · {n.against ? `${slotLabel(n.slot)} against ${slotLabel(n.against)}` : slotLabel(n.slot)}
            </p>
            <h2 className="mt-2 font-display text-title">
              <Link href={`/notes/${n.date}`} className="hover:text-accent hover:underline">
                {n.headline}
              </Link>
            </h2>
            <NoteBody paragraphs={n.paragraphs.slice(0, 1)} className="mt-3 text-body text-muted" />
          </li>
        ))}
      </ol>
    </article>
  );
}
