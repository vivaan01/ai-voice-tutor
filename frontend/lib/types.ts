export type Language = "en-IN" | "hi-IN" | "ta-IN" | "hinglish";
export type VoiceName = "female" | "male";
export type Source = "document" | "web" | "refusal";

export const LANGUAGES: { value: Language; label: string }[] = [
  { value: "en-IN", label: "English" },
  { value: "hi-IN", label: "हिन्दी" },
  { value: "hinglish", label: "Hinglish" },
  { value: "ta-IN", label: "தமிழ்" },
];

export type SessionInfo = {
  session_id: string;
  title: string;
  allowed_topic: string;
  chunk_count: number;
};

export type ChatReply = {
  reply_text: string;
  source: Source;
  audio_base64: string | null;
  audio_mime: string;
};

export type Message = {
  id: number;
  role: "user" | "tutor";
  text: string;
  source?: Source;
  note?: string;
};
