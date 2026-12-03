import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Arrow } from "@/components/marks";
import { NoteBody } from "@/components/note";
import { notes, snapshotIndex } from "@/lib/data";
import { day, slotLabel } from "@/lib/format";
import { plain } from "@/lib/notes";

export const dynamicParams = false;

export function generateStaticParams() {
  return notes().map((n) => ({ date: n.date }));
}

const find = (date: string) => notes().find((n) => n.date === date);

export async function generateMetadata({ params }: PageProps<"/notes/[date]">): Promise<Metadata> {
  const n = find((await params).date);
  if (!n) return {};
  return { title: `Note for ${day(n.date)}`, description: `${n.headline}. ${plain(n.paragraphs[0] ?? [])}`.slice(0, 300) };
}

export default async function NotePage({ params }: PageProps<"/notes/[date]">) {
  const all = notes();
  const { date } = await params;
  const i = all.findIndex((n) => n.date === date);
  if (i < 0) notFound();
  const n = all[i];
  const newer = all[i - 1];
  const older = all[i + 1];
  const files = snapshotIndex().filter((e) => e.slot === n.slot || e.slot === n.against);

  return (
    <article className="mx-auto max-w-3xl px-4 sm:px-6">
      <Link href="/notes" className="inline-flex items-center gap-1.5 pt-2 text-small text-muted hover:text-ink">
        <Arrow dir="right" className="rotate-180" />
        Every note
      </Link>
      <p className="ledger pt-6 text-caption uppercase tracking-[0.12em] text-muted">Note for {day(n.date)}</p>
      <h1 className="mt-4 font-display text-h1 font-[380] tracking-[-0.015em]">{n.headline}</h1>
      <NoteBody paragraphs={n.paragraphs} className="mt-8 text-lead" />

      <aside className="mt-10 rounded-card border border-line bg-surface p-5 text-small text-muted">
        <p>
          Written by code from two snapshots: {slotLabel(n.slot)}
          {n.against ? ` against ${slotLabel(n.against)}` : ""}. Nothing in it was typed by hand. The files it reads:
        </p>
        <ul className="mt-2 space-y-1">
          {files.map((e) => (
            <li key={e.slot}>
              <a href={`/data/${e.file}`} className="link ledger" download>
                {e.file}
              </a>
            </li>
          ))}
        </ul>
      </aside>

      <nav aria-label="Other notes" className="mt-10 flex justify-between gap-4 text-small">
        {older ? (
          <Link href={`/notes/${older.date}`} className="link">
            Earlier: {day(older.date)}
          </Link>
        ) : (
          <span />
        )}
        {newer && (
          <Link href={`/notes/${newer.date}`} className="link">
            Later: {day(newer.date)}
          </Link>
        )}
      </nav>
    </article>
  );
}
