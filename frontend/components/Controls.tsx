"use client";

import { useState } from "react";
import { LANGUAGES, type Language, type VoiceName } from "@/lib/types";

type Props = {
  disabled: boolean; // no session yet
  thinking: boolean;
  listening: boolean;
  micSupported: boolean;
  interim: string;
  language: Language;
  voice: VoiceName;
  voices: VoiceName[]; // only avatars that are actually installed
  onLanguage: (l: Language) => void;
  onVoice: (v: VoiceName) => void;
  onMic: () => void;
  onSend: (text: string) => void;
};

export default function Controls(p: Props) {
  const [text, setText] = useState("");

  function send(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t || p.disabled || p.thinking) return;
    p.onSend(t);
    setText("");
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex overflow-hidden rounded-lg border border-slate-700" role="group" aria-label="Language">
          {LANGUAGES.map((l) => (
            <button
              key={l.value}
              type="button"
              onClick={() => p.onLanguage(l.value)}
              aria-pressed={p.language === l.value}
              className={`px-3 py-1.5 text-sm ${p.language === l.value ? "bg-indigo-600 text-white" : "bg-slate-900 text-slate-300 hover:bg-slate-800"}`}
            >
              {l.label}
            </button>
          ))}
        </div>
        {p.voices.length > 1 && (
        <div className="flex overflow-hidden rounded-lg border border-slate-700" role="group" aria-label="Tutor voice">
          {p.voices.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => p.onVoice(v)}
              aria-pressed={p.voice === v}
              className={`px-3 py-1.5 text-sm capitalize ${p.voice === v ? "bg-indigo-600 text-white" : "bg-slate-900 text-slate-300 hover:bg-slate-800"}`}
            >
              {v}
            </button>
          ))}
        </div>
        )}
      </div>

      <form onSubmit={send} className="flex gap-2">
        <button
          type="button"
          onClick={p.onMic}
          disabled={p.disabled || !p.micSupported}
          title={p.micSupported ? (p.listening ? "Stop listening" : "Speak your question") : "Speech recognition needs desktop Chrome. Type instead."}
          aria-label={p.listening ? "Stop listening" : "Speak"}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg disabled:opacity-30 ${
            p.listening ? "animate-pulse bg-rose-600" : "bg-slate-700 hover:bg-slate-600"
          }`}
        >
          🎤
        </button>
        <input
          value={p.listening ? p.interim : text}
          onChange={(e) => setText(e.target.value)}
          disabled={p.disabled || p.listening}
          placeholder={p.disabled ? "Upload a PDF or load a URL first" : p.listening ? "Listening…" : "Ask a question about your document"}
          className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm outline-none focus:border-indigo-500 disabled:opacity-60"
          maxLength={1000}
        />
        <button
          type="submit"
          disabled={p.disabled || p.thinking || !text.trim()}
          className="rounded-lg bg-indigo-600 px-4 text-sm font-medium hover:bg-indigo-500 disabled:opacity-40"
        >
          Send
        </button>
      </form>
    </section>
  );
}
