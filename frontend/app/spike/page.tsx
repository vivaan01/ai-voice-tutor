"use client";

// Phase 1 step 1 spike: the avatar lip-syncs hardcoded edge-tts MP3s via HeadAudio.
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { avatarAvailable, type Avatar, type Voice } from "@/lib/avatar";

const AvatarStage = dynamic(() => import("@/components/AvatarStage"), { ssr: false });

const SAMPLES: { file: string; label: string; voice: Voice }[] = [
  { file: "hi-female.mp3", label: "Hindi (Swara, female)", voice: "female" },
  { file: "hi-male.mp3", label: "Hindi (Madhur, male)", voice: "male" },
  { file: "ta-female.mp3", label: "Tamil (Pallavi, female)", voice: "female" },
  { file: "en-female.mp3", label: "English (Neerja, female)", voice: "female" },
];

export default function SpikePage() {
  const [voice, setVoice] = useState<Voice>("female");
  const [avatar, setAvatar] = useState<Avatar | null>(null);
  const [status, setStatus] = useState("Loading avatar…");
  const [hasMale, setHasMale] = useState(false);
  useEffect(() => {
    void avatarAvailable("male").then(setHasMale);
  }, []);

  async function play(file: string) {
    if (!avatar) return;
    await avatar.unlockAudio(); // inside the click handler, so autoplay allows it
    setStatus(`Playing ${file}`);
    const res = await fetch(`/spike/${file}`);
    if (!res.ok) {
      setStatus("Clip not found. Generate the clips first: cd backend && .venv/bin/python scripts/make_spike_audio.py");
      return;
    }
    await avatar.speak(await res.arrayBuffer());
    setStatus("Done");
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-6">
      <h1 className="text-xl font-semibold">Lip-sync spike</h1>
      <AvatarStage
        voice={voice}
        onReady={(a) => {
          setAvatar(a);
          if (a) setStatus("Ready");
        }}
      />
      <div className="flex flex-wrap gap-2">
        {(hasMale ? (["female", "male"] as Voice[]) : (["female"] as Voice[])).map((v) => (
          <button
            key={v}
            onClick={() => setVoice(v)}
            className={`rounded px-3 py-1 text-sm ${voice === v ? "bg-indigo-600" : "bg-slate-700"}`}
          >
            {v} avatar
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {SAMPLES.filter((s) => hasMale || s.voice === "female").map((s) => (
          <button
            key={s.file}
            disabled={!avatar}
            onClick={() => play(s.file)}
            className="rounded bg-emerald-700 px-3 py-2 text-sm disabled:opacity-40"
          >
            ▶ {s.label}
          </button>
        ))}
        <button onClick={() => avatar?.stop()} className="rounded bg-rose-700 px-3 py-2 text-sm">
          ■ Stop
        </button>
      </div>
      <p className="text-sm text-slate-400">{status}</p>
    </main>
  );
}
