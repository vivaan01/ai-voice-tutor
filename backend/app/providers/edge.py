"""edge-tts (unofficial Microsoft Edge read-aloud). Can fail or be throttled: the caller degrades to text."""
import edge_tts


class EdgeTTS:
    async def synthesize(self, text: str, voice: str) -> bytes:
        communicate = edge_tts.Communicate(text, voice, connect_timeout=10, receive_timeout=30)
        audio = bytearray()
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio.extend(chunk["data"])
        if not audio:
            raise RuntimeError("edge-tts returned no audio")
        return bytes(audio)
