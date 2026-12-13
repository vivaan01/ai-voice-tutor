"use client";

import { useEffect, useRef } from "react";
import type { Message, Source } from "@/lib/types";

const BADGE: Record<Source, { label: string; cls: string }> = {
  document: { label: "From your document", cls: "bg-emerald-900/60 text-emerald-300" },
  web: { label: "From the web", cls: "bg-sky-900/60 text-sky-300" },
  refusal: { label: "Off topic", cls: "bg-amber-900/60 text-amber-300" },
};

export default function Transcript({ messages, thinking }: { messages: Message[]; thinking: boolean }) {
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages.length, thinking]);

  if (!messages.length && !thinking) {
    return <p className="text-sm text-slate-500">Captions appear here.</p>;
  }
  return (
    <div className="flex max-h-80 flex-col gap-3 overflow-y-auto pr-1">
      {messages.map((m) => (
        <div key={m.id} className={m.role === "user" ? "self-end max-w-[85%]" : "self-start max-w-[85%]"}>
          <div className={`rounded-xl px-3 py-2 text-sm leading-relaxed ${m.role === "user" ? "bg-indigo-700" : "bg-slate-800"}`}>
            {m.text}
          </div>
          {m.source && (
            <span className={`mt-1 inline-block rounded px-2 py-0.5 text-[11px] ${BADGE[m.source].cls}`}>{BADGE[m.source].label}</span>
          )}
          {m.note && <span className="ml-2 text-[11px] text-slate-500">{m.note}</span>}
        </div>
      ))}
      {thinking && <div className="self-start animate-pulse text-sm text-slate-400">Tutor is thinking…</div>}
      <div ref={endRef} />
    </div>
  );
}
