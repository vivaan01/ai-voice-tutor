// Thin wrapper around TalkingHead + HeadAudio (audio-driven lip-sync).
// Both libraries are vendored in public/vendor/ and loaded with a native import()
// that the bundler ignores; `three` resolves through the import map in app/layout.tsx.
// Wiring follows the HeadAudio README and its tester.html.

export type Voice = "female" | "male";

const AVATARS: Record<Voice, { url: string; body: "F" | "M" }> = {
  female: { url: "/avatars/female.glb", body: "F" },
  male: { url: "/avatars/male.glb", body: "M" },
};

/**
 * True if the avatar file is served. male.glb is git-ignored (no stated licence), so a fresh clone
 * has no male avatar and the Male option must be hidden.
 */
export async function avatarAvailable(voice: Voice): Promise<boolean> {
  try {
    const res = await fetch(AVATARS[voice].url, { method: "HEAD", cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  }
}

const VENDOR = "/vendor";
const AUDIO_DELAY_SEC = 0.1; // compensates HeadAudio's ~50-100 ms processing latency

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

function nativeImport(url: string): Promise<Any> {
  return import(/* webpackIgnore: true */ url);
}

export class Avatar {
  private head: Any;
  private headaudio: Any;
  private voice: Voice | null = null;
  private finishSpeaking: (() => void) | null = null;
  private disposed = false;

  private constructor(head: Any, headaudio: Any) {
    this.head = head;
    this.headaudio = headaudio;
  }

  static async create(el: HTMLElement, voice: Voice, onProgress?: (pct: number) => void): Promise<Avatar> {
    const { TalkingHead } = await nativeImport(`${VENDOR}/talkinghead/talkinghead.mjs`);
    const { HeadAudio } = await nativeImport(`${VENDOR}/headaudio/headaudio.min.mjs`);

    const head = new TalkingHead(el, {
      ttsEndpoint: "N/A", // we never use TalkingHead's own TTS
      lipsyncModules: [], // lip-sync comes from HeadAudio, not the text-driven modules
      cameraView: "upper",
      mixerGainSpeech: 3,
      cameraRotateEnable: false,
    });

    await head.audioCtx.audioWorklet.addModule(`${VENDOR}/headaudio/headworklet.min.mjs`);
    const headaudio = new HeadAudio(head.audioCtx, {
      visemeMinMs: 120,
      processorOptions: {},
      parameterData: { vadGateActiveDb: -40, vadGateInactiveDb: -60 },
    });
    await headaudio.loadModel(`${VENDOR}/headaudio/model-en-mixed.bin`);

    // Speech gain -> HeadAudio (analysis tap), and speech gain -> delay -> reverb -> speakers.
    head.audioSpeechGainNode.connect(headaudio);
    const delay = new DelayNode(head.audioCtx, { delayTime: AUDIO_DELAY_SEC });
    head.audioSpeechGainNode.disconnect(head.audioReverbNode);
    head.audioSpeechGainNode.connect(delay);
    delay.connect(head.audioReverbNode);

    headaudio.onvalue = (key: string, value: number) => {
      const mt = head.mtAvatar?.[key];
      if (mt) Object.assign(mt, { newvalue: value, needsUpdate: true });
    };
    head.opt.update = headaudio.update.bind(headaudio);

    const avatar = new Avatar(head, headaudio);
    await avatar.setVoice(voice, onProgress);
    return avatar;
  }

  /** Autoplay policy: must be called from a user gesture at least once. */
  async unlockAudio(): Promise<void> {
    if (this.head.audioCtx.state !== "running") await this.head.audioCtx.resume();
  }

  async setVoice(voice: Voice, onProgress?: (pct: number) => void): Promise<void> {
    if (voice === this.voice) return;
    this.stop();
    const a = AVATARS[voice];
    await this.head.showAvatar(
      { url: a.url, body: a.body, avatarMood: "neutral", lipsyncLang: "en" },
      (ev: ProgressEvent) => {
        if (onProgress && ev.lengthComputable) onProgress(Math.round((ev.loaded / ev.total) * 100));
      },
    );
    this.voice = voice;
  }

  /** Plays an MP3 (or any decodable audio) and resolves when it finishes or is stopped. */
  async speak(audio: ArrayBuffer): Promise<void> {
    if (this.disposed) return;
    this.stop();
    await this.unlockAudio();
    const buffer: AudioBuffer = await this.head.audioCtx.decodeAudioData(audio);
    return new Promise<void>((resolve) => {
      this.finishSpeaking = resolve;
      this.head.speakMarker(this.headaudio.resetTimer.bind(this.headaudio));
      this.head.speakAudio({ audio: buffer }, { isRaw: true });
      this.head.speakMarker(() => this.resolveSpeaking());
    });
  }

  /** Stops current speech immediately (e.g. mic press or new upload). */
  stop(): void {
    try {
      this.head.stopSpeaking();
    } catch {
      /* not speaking */
    }
    this.resolveSpeaking();
  }

  private resolveSpeaking() {
    const done = this.finishSpeaking;
    this.finishSpeaking = null;
    done?.();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    try {
      this.headaudio.disconnect();
    } catch {
      /* already disconnected */
    }
    // TalkingHead keeps calling audioCtx.suspend()/resume() from its own handlers after dispose(),
    // which throw once the context is closed. So we leave it suspended (dispose() suspends it) instead
    // of closing it. Only React's dev double-mount disposes; production mounts the stage once.
    this.head.dispose();
  }
}
