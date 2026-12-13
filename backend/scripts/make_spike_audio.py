"""Generate the sample clips used by the /spike lip-sync check page.

Run from backend/:  .venv/bin/python scripts/make_spike_audio.py
The MP3s are Microsoft neural-voice output fetched through edge-tts, so they are not committed.
"""
import asyncio
from pathlib import Path

import edge_tts

OUT = Path(__file__).resolve().parents[2] / "frontend" / "public" / "spike"

CLIPS = {
    "hi-female.mp3": ("hi-IN-SwaraNeural", "नमस्ते! मैं आपकी AI tutor हूँ। आज हम React hooks के बारे में सीखेंगे। useState hook component का state याद रखता है।"),
    "hi-male.mp3": ("hi-IN-MadhurNeural", "नमस्ते! मैं आपका AI tutor हूँ। useEffect hook side effects चलाने के लिए होता है, जैसे data fetch करना।"),
    "ta-female.mp3": ("ta-IN-PallaviNeural", "வணக்கம்! நான் உங்கள் AI tutor. useState hook ஒரு component-இன் state-ஐ நினைவில் வைக்கிறது."),
    "en-female.mp3": ("en-IN-NeerjaNeural", "Hello! I am your AI tutor. The useState hook lets a component remember a value between renders."),
}


async def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (voice, text) in CLIPS.items():
        await edge_tts.Communicate(text, voice).save(str(OUT / name))
        print("wrote", OUT / name)


if __name__ == "__main__":
    asyncio.run(main())
