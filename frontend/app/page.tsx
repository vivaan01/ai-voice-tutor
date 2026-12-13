"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import Controls from "@/components/Controls";
import SourceInput from "@/components/SourceInput";
import Transcript from "@/components/Transcript";
import { ApiError, base64ToArrayBuffer, chat, createSession, deleteSession, health } from "@/lib/api";
import { avatarAvailable, type Avatar } from "@/lib/avatar";
import { listen, speechSupported } from "@/lib/speech";
import type { Language, Message, SessionInfo, VoiceName } from "@/lib/types";

const AvatarStage = dynamic(() => import("@/components/AvatarStage"), { ssr: false });

let nextId = 1;

export default function Home() {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [ingesting, setIngesting] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [language, setLanguage] = useState<Language>("en-IN");
  const [voice, setVoice] = useState<VoiceName>("female");
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [micSupported, setMicSupported] = useState(false);
  const [voices, setVoices] = useState<VoiceName[]>(["female"]);

  const avatarRef = useRef<Avatar | null>(null);
  const stopListeningRef = useRef<(() => void) | null>(null);
  const turnRef = useRef(0); // ignores replies that arrive after a new upload

  useEffect(() => {
    // Feature detection must run in the browser after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMicSupported(speechSupported());
    health()
      .then((h) => !h.llm_configured && setBanner("The server has no NVIDIA_API_KEY. Add it to backend/.env and restart the backend."))
      .catch((e: ApiError) => setBanner(e.message));
    // male.glb is not in the repo (no stated licence): offer Male only if it has been added locally.
    void avatarAvailable("male").then((ok) => ok && setVoices(["female", "male"]));
  }, []);

  const addMessage = (m: Omit<Message, "id">) => setMessages((prev) => [...prev, { ...m, id: nextId++ }]);

  const send = useCallback(
    async (text: string) => {
      if (!session || thinking) return;
      const avatar = avatarRef.current;
      avatar?.stop();
      void avatar?.unlockAudio(); // inside the click/Enter gesture, so autoplay allows it
      setError(null);
      addMessage({ role: "user", text });
      setThinking(true);
      const turn = ++turnRef.current;
      try {
        const reply = await chat(session.session_id, text, language, voice);
        if (turn !== turnRef.current) return;
        addMessage({
          role: "tutor",
          text: reply.reply_text,
          source: reply.source,
          note: reply.audio_base64 ? undefined : "Audio unavailable, showing text only",
        });
        setThinking(false);
        if (reply.audio_base64 && avatar) {
          await avatar.speak(base64ToArrayBuffer(reply.audio_base64)).catch((e) => console.warn("playback failed", e));
        }
      } catch (e) {
        if (turn !== turnRef.current) return;
        const err = e as ApiError;
        if (err.code === "SESSION_NOT_FOUND") {
          setSession(null);
          setError("Your session expired (the server may have restarted). Please upload your document again.");
        } else {
          setError(err.message);
        }
      } finally {
        if (turn === turnRef.current) setThinking(false);
      }
    },
    [session, thinking, language, voice],
  );

  const sendRef = useRef(send);
  useEffect(() => {
    sendRef.current = send;
  }, [send]);

  async function loadSource(input: { file: File } | { url: string }) {
    avatarRef.current?.stop(); // a new upload stops playback
    stopListeningRef.current?.();
    turnRef.current++;
    setThinking(false);
    setError(null);
    setIngesting(true);
    const old = session;
    try {
      const s = await createSession(input);
      if (old) void deleteSession(old.session_id); // replaces the session
      setSession(s);
      setMessages([]);
    } catch (e) {
      setError((e as ApiError).message);
    } finally {
      setIngesting(false);
    }
  }

  function toggleMic() {
    if (listening) {
      stopListeningRef.current?.();
      return;
    }
    avatarRef.current?.stop(); // mic press stops current speech
    void avatarRef.current?.unlockAudio();
    setError(null);
    setInterim("");
    setListening(true);
    stopListeningRef.current = listen(language, {
      onInterim: setInterim,
      onFinal: (t) => void sendRef.current(t),
      onError: setError,
      onEnd: () => {
        setListening(false);
        setInterim("");
        stopListeningRef.current = null;
      },
    });
  }

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-4 p-4 sm:p-6">
      <header className="flex items-baseline justify-between">
        <h1 className="text-xl font-semibold">AI Voice Tutor</h1>
        <span className="text-xs text-slate-500">Answers only about your document</span>
      </header>

      {banner && <div className="rounded-lg border border-amber-700 bg-amber-950/60 px-3 py-2 text-sm text-amber-200">{banner}</div>}

      <SourceInput session={session} busy={ingesting} onSubmit={loadSource} />

      <AvatarStage voice={voice} thinking={thinking} onReady={(a) => (avatarRef.current = a)} />

      <Controls
        disabled={!session || ingesting}
        thinking={thinking}
        listening={listening}
        micSupported={micSupported}
        interim={interim}
        language={language}
        voice={voice}
        voices={voices}
        onLanguage={setLanguage}
        onVoice={setVoice}
        onMic={toggleMic}
        onSend={(t) => void send(t)}
      />

      {error && <div className="rounded-lg border border-red-800 bg-red-950/60 px-3 py-2 text-sm text-red-200">{error}</div>}

      <section className="rounded-xl border border-slate-800 bg-slate-900 p-4">
        <Transcript messages={messages} thinking={thinking} />
      </section>
    </main>
  );
}
