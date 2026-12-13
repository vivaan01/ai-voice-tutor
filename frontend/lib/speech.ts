// Browser Web Speech API (speech-to-text). Chrome only in practice; the text box always works.
import type { Language } from "./types";

// Minimal typings: SpeechRecognition is not in TypeScript's DOM lib.
type RecognitionResultEvent = { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> };
type RecognitionErrorEvent = { error: string };
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

// Hinglish is recognised as hi-IN.
const RECOGNITION_LANG: Record<Language, string> = { "en-IN": "en-IN", "hi-IN": "hi-IN", "ta-IN": "ta-IN", hinglish: "hi-IN" };

function ctor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function speechSupported(): boolean {
  return ctor() !== null;
}

export type ListenHandlers = {
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
};

/** Starts listening; returns a stop function. */
export function listen(language: Language, h: ListenHandlers): () => void {
  const Ctor = ctor();
  if (!Ctor) {
    h.onError("Speech recognition is not supported in this browser. Type your question instead.");
    h.onEnd();
    return () => {};
  }
  const rec = new Ctor();
  rec.lang = RECOGNITION_LANG[language];
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 1;
  let finalText = "";
  rec.onresult = (e) => {
    let interim = "";
    for (let i = 0; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finalText += r[0].transcript;
      else interim += r[0].transcript;
    }
    h.onInterim((finalText + interim).trim());
  };
  rec.onerror = (e) => {
    const messages: Record<string, string> = {
      "not-allowed": "Microphone access was denied. Allow it in Chrome, or type your question.",
      "no-speech": "I didn't hear anything. Try again, or type your question.",
      "audio-capture": "No microphone found. Type your question instead.",
      network: "Speech recognition needs an internet connection.",
    };
    if (e.error !== "aborted") h.onError(messages[e.error] ?? `Speech recognition error: ${e.error}`);
  };
  rec.onend = () => {
    if (finalText.trim()) h.onFinal(finalText.trim());
    h.onEnd();
  };
  rec.start();
  return () => rec.stop();
}
