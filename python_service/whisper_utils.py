import os
import subprocess
import uuid

_whisper_model = None

# Absolute path — fixes Windows WinError 2 caused by relative path lookups
UPLOAD_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tmp_uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

# ── Find ffmpeg binary ────────────────────────────────────────────────────────
_FFMPEG_CANDIDATES = [
    r"C:\Users\91781\OneDrive\Desktop\lens\server\node_modules\ffmpeg-static\ffmpeg.exe",
    r"C:\Users\91781\MediaGet2\ffmpeg.exe",
    r"C:\ffmpeg\bin\ffmpeg.exe",
    r"C:\Program Files\ffmpeg\bin\ffmpeg.exe",
    "ffmpeg",
]

def _find_ffmpeg() -> str:
    for c in _FFMPEG_CANDIDATES:
        if c == "ffmpeg":
            return "ffmpeg"
        if os.path.isfile(c):
            print(f"[whisper] ffmpeg found: {c}")
            return c
    print("[whisper] ffmpeg not found in known locations, trying PATH")
    return "ffmpeg"

FFMPEG_BIN = _find_ffmpeg()


# ── Whisper model ─────────────────────────────────────────────────────────────
def get_whisper_model():
    global _whisper_model
    if _whisper_model is None:
        import whisper
        print("[whisper] Loading base model...")
        _whisper_model = whisper.load_model("base")
        print("[whisper] Ready ✓")
    return _whisper_model


# ── Audio extraction ──────────────────────────────────────────────────────────
def extract_audio_from_video(video_path: str) -> str | None:
    """Extract audio from video → 16kHz mono WAV. Returns absolute path or None."""
    out_path   = os.path.abspath(os.path.join(UPLOAD_DIR, f"{uuid.uuid4().hex}_audio.wav"))
    video_path = os.path.abspath(video_path)

    try:
        result = subprocess.run(
            [FFMPEG_BIN, "-y", "-i", video_path,
             "-vn", "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1", out_path],
            capture_output=True, timeout=120
        )
        if result.returncode == 0 and os.path.isfile(out_path):
            print(f"[whisper] audio extracted → {os.path.getsize(out_path)} bytes")
            return out_path
        err = result.stderr.decode(errors="ignore")[:300]
        print(f"[whisper] ffmpeg failed (code {result.returncode}): {err}")
        return None
    except FileNotFoundError:
        print(f"[whisper] ffmpeg binary not found: {FFMPEG_BIN}")
        return None
    except subprocess.TimeoutExpired:
        print("[whisper] ffmpeg timed out")
        return None
    except Exception as e:
        print(f"[whisper] extract error: {e}")
        return None


# ── Transcription ─────────────────────────────────────────────────────────────
def transcribe(video_path: str) -> str:
    """Transcribe speech from video. Returns text or ''."""
    audio_path = None
    try:
        audio_path = extract_audio_from_video(video_path)
        if not audio_path or not os.path.isfile(audio_path):
            print("[whisper] No audio file — skipping transcription")
            return ""
        model      = get_whisper_model()
        result     = model.transcribe(audio_path, fp16=False)
        transcript = result.get("text", "").strip()
        print(f"[whisper] transcript ({len(transcript)} chars): {transcript[:200]}")
        return transcript
    except Exception as e:
        print(f"[whisper] transcribe error: {e}")
        return ""
    finally:
        if audio_path and os.path.exists(audio_path):
            try:
                os.remove(audio_path)
            except Exception:
                pass


def transcribe_audio_file(audio_path: str) -> str:
    """Transcribe a direct audio file."""
    try:
        model  = get_whisper_model()
        result = model.transcribe(os.path.abspath(audio_path), fp16=False)
        return result.get("text", "").strip()
    except Exception as e:
        print(f"[whisper] transcribe_audio_file error: {e}")
        return ""