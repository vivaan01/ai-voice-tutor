import type { ChatReply, Language, SessionInfo, VoiceName } from "./types";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, init);
  } catch {
    throw new ApiError("NETWORK", "Cannot reach the tutor server. Is the backend running on " + API_URL + "?");
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(body?.error?.code ?? "PROVIDER_ERROR", body?.error?.message ?? `Server error ${res.status}`);
  }
  return body as T;
}

export function health() {
  return request<{ ok: boolean; llm_configured: boolean }>("/api/health");
}

export function createSession(input: { file: File } | { url: string }) {
  const form = new FormData();
  if ("file" in input) form.append("file", input.file);
  else form.append("url", input.url);
  return request<SessionInfo>("/api/sessions", { method: "POST", body: form });
}

export function chat(sessionId: string, text: string, language: Language, voice: VoiceName) {
  return request<ChatReply>(`/api/sessions/${sessionId}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, language, voice }),
  });
}

export function deleteSession(sessionId: string) {
  return request<void>(`/api/sessions/${sessionId}`, { method: "DELETE" }).catch(() => undefined);
}

export function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}
