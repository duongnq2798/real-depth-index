"use client";

import { useState } from "react";

/**
 * Share the headline: a plain X intent link (no script, no tracking) and a copy-link button.
 * The text is the snapshot's own sentence, built on the server.
 */
export function ShareRow({ text, url }: { text: string; url: string }) {
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");
  const intent = `https://x.com/intent/post?${new URLSearchParams({ text, url }).toString()}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("copied");
    } catch {
      setCopied("failed");
    }
  };
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3">
      <a
        href={intent}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-10 items-center rounded-pill bg-accent px-5 text-small font-medium text-accent-ink hover:opacity-90 motion-safe:active:scale-[0.98]"
      >
        Post this on X
      </a>
      <button
        type="button"
        onClick={copy}
        className="inline-flex h-10 items-center rounded-pill border border-line-strong px-5 text-small font-medium text-ink hover:border-ink motion-safe:active:scale-[0.98]"
      >
        Copy link
      </button>
      <span role="status" className="text-small text-muted">
        {copied === "copied" ? "Link copied." : copied === "failed" ? url : ""}
      </span>
    </div>
  );
}
