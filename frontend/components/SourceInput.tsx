"use client";

import { useRef, useState } from "react";
import type { SessionInfo } from "@/lib/types";

type Props = {
  session: SessionInfo | null;
  busy: boolean;
  onSubmit: (input: { file: File } | { url: string }) => void;
};

const MAX_MB = 20;

export default function SourceInput({ session, busy, onSubmit }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  function pickFile(f: File | undefined) {
    if (!f) return;
    setLocalError(null);
    if (f.type && f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) {
      setLocalError("Please choose a PDF file.");
    } else if (f.size > MAX_MB * 1024 * 1024) {
      setLocalError(`The PDF is larger than ${MAX_MB} MB.`);
    } else {
      onSubmit({ file: f });
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  function submitUrl(e: React.FormEvent) {
    e.preventDefault();
    const u = url.trim();
    if (!/^https?:\/\//i.test(u)) {
      setLocalError("Enter a full http:// or https:// URL.");
      return;
    }
    setLocalError(null);
    onSubmit({ url: u });
  }

  return (
    <section className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium hover:bg-indigo-500 disabled:opacity-40"
        >
          Upload PDF
        </button>
        <input ref={fileRef} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => pickFile(e.target.files?.[0])} />
        <span className="text-xs text-slate-500">or</span>
        <form onSubmit={submitUrl} className="flex min-w-0 flex-1 gap-2">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste a docs URL, e.g. https://react.dev/reference/react/useState"
            disabled={busy}
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={busy || !url.trim()}
            className="rounded-lg bg-slate-700 px-3 py-2 text-sm hover:bg-slate-600 disabled:opacity-40"
          >
            Load
          </button>
        </form>
      </div>
      {busy && <p className="text-sm text-slate-400">Reading the document…</p>}
      {localError && <p className="text-sm text-red-400">{localError}</p>}
      {session && !busy && (
        <p className="text-sm text-slate-300">
          <span className="font-medium text-slate-100">{session.title}</span>
          <span className="text-slate-500"> · {session.chunk_count} sections · topic: </span>
          <span className="text-emerald-300">{session.allowed_topic}</span>
        </p>
      )}
    </section>
  );
}
