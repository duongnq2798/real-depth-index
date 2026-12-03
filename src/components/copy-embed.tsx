"use client";

import { useId, useRef, useState } from "react";

/** The embed code with a copy button. Falls back to selecting the text when the clipboard is unavailable. */
export function CopyEmbed({ code }: { code: string }) {
  const [state, setState] = useState<"idle" | "copied" | "select">("idle");
  const ref = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setState("copied");
    } catch {
      ref.current?.focus();
      ref.current?.select();
      setState("select");
    }
  };
  return (
    <div>
      <label htmlFor={id} className="text-caption text-muted">
        Embed code
      </label>
      <textarea
        id={id}
        ref={ref}
        readOnly
        value={code}
        rows={3}
        spellCheck={false}
        onFocus={(e) => e.currentTarget.select()}
        className="ledger mt-1 block w-full resize-none rounded-md border border-line-strong bg-paper p-3 text-caption text-ink"
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={copy}
          className="inline-flex h-10 items-center rounded-pill bg-accent px-5 text-small font-medium text-accent-ink hover:opacity-90 motion-safe:active:scale-[0.98]"
        >
          Copy embed code
        </button>
        <span role="status" className="text-small text-muted">
          {state === "copied" ? "Copied. Paste it into any page that allows iframes." : state === "select" ? "Selected: press Ctrl+C or Cmd+C to copy." : ""}
        </span>
      </div>
    </div>
  );
}
