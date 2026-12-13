"use client";

// 16:9 avatar box. Client-only: import it through next/dynamic with { ssr: false }.
import { useEffect, useRef, useState } from "react";
import { Avatar, type Voice } from "@/lib/avatar";

type Props = {
  voice: Voice;
  thinking?: boolean;
  onReady?: (avatar: Avatar | null) => void;
};

export default function AvatarStage({ voice, thinking = false, onReady }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const avatarRef = useRef<Avatar | null>(null);
  const voiceRef = useRef(voice);
  const onReadyRef = useRef(onReady);
  const [progress, setProgress] = useState<number | null>(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  // Create once per mount (React dev mounts twice; the cancelled flag handles that).
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    let cancelled = false;
    let created: Avatar | null = null;
    const initialVoice = voiceRef.current;
    Avatar.create(el, initialVoice, (p) => !cancelled && setProgress(p))
      .then((a) => {
        created = a;
        if (cancelled) return a.dispose();
        avatarRef.current = a;
        if (process.env.NODE_ENV !== "production") Object.assign(window, { __avatar: a }); // debugging only
        setProgress(null);
        onReadyRef.current?.(a);
        // The toggle may have changed while the first avatar was loading.
        if (voiceRef.current !== initialVoice) void a.setVoice(voiceRef.current);
      })
      .catch((e) => {
        console.error("Avatar failed to load", e);
        if (!cancelled) setError(String(e?.message ?? e));
      });
    return () => {
      cancelled = true;
      onReadyRef.current?.(null);
      if (created) created.dispose();
      avatarRef.current = null;
      el.replaceChildren();
    };
  }, []);

  // Switch avatar (and body) when the voice changes.
  useEffect(() => {
    voiceRef.current = voice;
    const a = avatarRef.current;
    if (!a) return;
    setProgress(0);
    a.setVoice(voice, setProgress)
      .catch((e) => setError(String(e?.message ?? e)))
      .finally(() => setProgress(null));
  }, [voice]);

  return (
    <div className="relative w-full aspect-video overflow-hidden rounded-xl bg-gradient-to-b from-slate-700 to-slate-900">
      <div ref={boxRef} className="absolute inset-0" />
      {progress !== null && !error && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-200">
          Loading avatar… {progress}%
        </div>
      )}
      {thinking && (
        <div className="absolute left-3 top-3 rounded-full bg-black/60 px-3 py-1 text-xs text-white animate-pulse">
          Thinking…
        </div>
      )}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-red-300">
          Avatar error: {error}
        </div>
      )}
    </div>
  );
}
