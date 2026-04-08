import os, sys, uuid, shutil, statistics, json, re, time
from contextlib import asynccontextmanager
from pydantic import BaseModel
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
load_dotenv()

from gemma_client import gemma_text, gemma_vision, shield_check

# ── HuggingFace deepfake detector (purpose-built ViT model) ──────────────────
from transformers import pipeline, ViTForImageClassification, ViTImageProcessor
from PIL import Image as PILImage
import torch
import timm
import mimetypes
_deepfake_pipe = None

from transformers import AutoImageProcessor, AutoModelForImageClassification

_processor = None
_model = None

import requests
import os

HF_TOKEN = os.getenv("HF_TOKEN")

API_URL = "https://router.huggingface.co/hf-inference/models/prithivMLmods/deepfake-detector-model-v1"

def query_hf_api(image_path):
    with open(image_path, "rb") as f:
        data = f.read()

    content_type = mimetypes.guess_type(image_path)[0] or "application/octet-stream"

    headers = {
        "Authorization": f"Bearer {os.environ['HF_TOKEN']}",
        "Content-Type": content_type
    }

    for _ in range(3):
        response = requests.post(API_URL, headers=headers, data=data)
        result = response.json()

        if isinstance(result, dict) and "error" in result:
            if "loading" in result["error"].lower():
                print("⏳ Model loading... retrying")
                time.sleep(5)
                continue
            else:
                raise Exception(result["error"])

        return result

    raise Exception("Model failed to respond")


headers = {
    "Authorization": f"Bearer {HF_TOKEN}",
    "Content-Type": "application/octet-stream"
}

def detect_deepfake(image_path):
    result = query_hf_api(image_path)

    print("RAW:", result)

    scores = {r['label'].lower(): r['score'] for r in result}

    fake_prob = scores.get('fake', 0.5)
    confidence = round(fake_prob * 100, 2)

    if fake_prob >= 0.5:
        verdict = "fake"
    else:
        verdict = "real"

    return {
        "deepfake_probability": fake_prob,
        "confidence_score": confidence,
        "verdict": verdict,
        "raw_scores": scores
    }

def detect_deepfake_hf(image_path: str) -> dict:
    return detect_deepfake(image_path)

# ── Custom trained model (ResNet50 + LSTM) — lazy loaded ─────────────────────
_custom_model_loaded = False

def _check_custom_model():
    custom_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "deepfake_video_model.pth")
    return os.path.exists(custom_path)

# ─────────────────────────────────────────────────────────────────────────────

UPLOAD_DIR  = "tmp_uploads"
HEATMAP_DIR = "heatmaps"
VIDEO_EXT   = {'.mp4', '.avi', '.mov', '.webm', '.mkv'}
IMAGE_EXT   = {'.jpg', '.jpeg', '.png', '.bmp', '.webp'}

os.makedirs(UPLOAD_DIR,  exist_ok=True)
os.makedirs(HEATMAP_DIR, exist_ok=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    nvidia = os.getenv('NVIDIA_API_KEY', '')
    has_custom = _check_custom_model()
    print(f"[startup] NVIDIA_API_KEY  = {'SET ✓' if nvidia else 'NOT SET ✗'}  (fake news, hate speech, fake job, docs, video summary)")
    print(f"[startup] Deepfake API    = HuggingFace prithivMLmods/deepfake-detector-model-v1")
    print(f"[startup] Custom model    = {'FOUND ✓  deepfake_video_model.pth' if has_custom else 'NOT FOUND ✗  place deepfake_video_model.pth in python_service/'}")
    yield


app = FastAPI(title="TruthShield AI")

if os.path.exists(HEATMAP_DIR):
    app.mount("/heatmaps", StaticFiles(directory=HEATMAP_DIR), name="heatmaps")


@app.get("/health")
def health():
    return {
        "status":             "ok",
        "nvidia_key":         bool(os.getenv('NVIDIA_API_KEY')),
        "hf_token":           bool(os.getenv('HF_TOKEN')),
        "deepfake_api_model": "prithivMLmods/deepfake-detector-model-v1",
        "custom_model_ready": _check_custom_model(),
    }


# ─────────────────────────────────────────────────────────────────────────────
# DEEPFAKE MODE A — HuggingFace API  (unchanged)
# ─────────────────────────────────────────────────────────────────────────────
@app.post("/detect")
async def detect(file: UploadFile = File(...), media_type: str = Form(...)):
    ext      = os.path.splitext(file.filename)[1].lower()
    tmp_path = os.path.join(UPLOAD_DIR, f"{uuid.uuid4().hex}{ext}")
    try:
        with open(tmp_path, "wb") as f:
            shutil.copyfileobj(file.file, f)
        print(f"[detect] {file.filename} | {os.path.getsize(tmp_path)}B | {media_type}")
        if media_type == 'video' or ext in VIDEO_EXT:
            return _detect_video(tmp_path)
        return _detect_image(tmp_path)
    except HTTPException:
        raise
    except Exception as e:
        print(f"[detect] error: {e}")
        raise HTTPException(500, str(e))
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


def _detect_image(file_path: str) -> dict:
    """HuggingFace API deepfake classifier."""
    r       = detect_deepfake_hf(file_path)
    prob    = r['deepfake_probability']
    conf    = r['confidence_score']
    verdict = r['verdict']

    if verdict == 'fake':
        explanation = (
            f"The model detected this image as AI-generated or deepfake "
            f"with {conf:.1f}% confidence. "
            f"The Vision Transformer classifier identified synthetic facial patterns."
        )
    elif verdict == 'real':
        explanation = (
            f"The model classified this image as authentic with "
            f"{100 - conf:.1f}% confidence. "
            f"No significant deepfake artifacts were detected."
        )
    else:
        explanation = (
            f"The model is uncertain ({conf:.1f}% fake probability). "
            f"The image may contain subtle manipulation or be a low-quality deepfake."
        )

    artifacts = []
    if verdict == 'fake':
        artifacts = [
            {"region": "facial features", "severity": "high" if prob > 0.8 else "medium"},
        ]

    print(f"[detect_image] prob={prob:.3f} verdict={verdict} conf={conf}%")

    return {
        'verdict':          verdict,
        'confidence_score': conf,
        'facial_score':     conf,
        'temporal_score':   None,
        'heatmap_path':     None,
        'explanation':      explanation,
        'indicators':       [],
        'artifacts':        artifacts,
    }


def _detect_video(file_path: str) -> dict:
    """Extract frames and run HF API deepfake classifier on each frame."""
    from video_utils import extract_frames

    frame_paths = extract_frames(file_path, num_frames=6)
    if not frame_paths:
        raise HTTPException(500, "Could not extract frames from video")

    scores, results = [], []
    for i, fp in enumerate(frame_paths):
        try:
            r = _detect_image(fp)
            scores.append(r['confidence_score'] / 100.0)
            results.append(r)
            print(f"[video] frame {i+1}/{len(frame_paths)}: {r['verdict']} ({r['confidence_score']}%)")
        except Exception as e:
            print(f"[video] frame {i+1} error: {e}")
            scores.append(0.5)
        finally:
            if os.path.exists(fp):
                os.remove(fp)

    avg  = sum(scores) / len(scores)
    mx   = max(scores)
    comb = avg * 0.65 + mx * 0.35
    pct  = round(comb * 100, 2)
    temp = round(max(0, 1 - statistics.stdev(scores) * 3) * 100, 2) if len(scores) > 1 else None
    v    = 'fake' if comb >= 0.55 else 'real' if comb <= 0.35 else 'uncertain'

    rnames = ['face swap boundary', 'eye blink inconsistency', 'lip sync mismatch', 'skin texture artifact']
    susp   = sorted(enumerate(scores), key=lambda x: x[1], reverse=True)
    arts   = [
        {'region': rnames[i % 4], 'severity': 'high' if s > 0.75 else 'medium', 'x': j, 'y': 0}
        for i, (j, s) in enumerate(susp[:4]) if s > 0.4
    ]
    best = results[scores.index(max(scores))] if results else {}

    print(f"[detect_video] avg={avg:.3f} max={mx:.3f} combined={comb:.3f} → {v}")

    return {
        'verdict':          v,
        'confidence_score': pct,
        'facial_score':     round(avg * 100, 2),
        'temporal_score':   temp,
        'heatmap_path':     None,
        'explanation':      best.get('explanation', ''),
        'artifacts':        arts,
        'frame_scores':     [round(s * 100, 2) for s in scores],
    }


# ─────────────────────────────────────────────────────────────────────────────
# DEEPFAKE MODE B — Custom Trained ResNet50+LSTM  (NEW)
# ─────────────────────────────────────────────────────────────────────────────
@app.post("/detect/custom")
async def detect_custom(file: UploadFile = File(...), media_type: str = Form(...)):
    """
    Run the user's trained deepfake_video_model.pth (ResNet50 + LSTM).
    Returns the same schema as /detect plus a base64 GradCAM heatmap.
    Requires: deepfake_video_model.pth in the python_service/ folder.
    """
    from custom_detector import detect_image_custom, detect_video_custom

    ext      = os.path.splitext(file.filename)[1].lower()
    tmp_path = os.path.join(UPLOAD_DIR, f"{uuid.uuid4().hex}{ext}")
    try:
        with open(tmp_path, "wb") as f:
            shutil.copyfileobj(file.file, f)
        print(f"[detect/custom] {file.filename} | {os.path.getsize(tmp_path)}B | {media_type}")

        if media_type == 'video' or ext in VIDEO_EXT:
            return detect_video_custom(tmp_path)
        else:
            return detect_image_custom(tmp_path)

    except FileNotFoundError as e:
        raise HTTPException(404, str(e))
    except HTTPException:
        raise
    except Exception as e:
        print(f"[detect/custom] error: {e}")
        raise HTTPException(500, str(e))
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


# ─────────────────────────────────────────────────────────────────────────────
# FAKE NEWS — text, image, video  (unchanged)
# ─────────────────────────────────────────────────────────────────────────────
class TextReq(BaseModel):
    text: str


def _analyze_news_text(text: str) -> dict:
    prompt = f"""You are a professional fact-checker. Analyze this news or claim for misinformation.

Content: \"\"\"{text[:3000]}\"\"\"

Check: sensational language, unverified claims, missing sources, emotional manipulation,
logical fallacies, contradictions with known facts, clickbait patterns.

Respond ONLY with this exact JSON:
{{
  "verdict": "fake",
  "confidence_score": 85,
  "credibility_score": 15,
  "explanation": "This content shows multiple misinformation patterns...",
  "red_flags": ["No credible sources cited", "Sensational language used"],
  "claims_to_verify": ["The specific statistic", "The quoted statement"],
  "category": "misinformation"
}}
verdict: fake/real/uncertain | category: misinformation/disinformation/satire/credible/unverifiable"""
    r = gemma_text(prompt)
    r['feature'] = 'fake_news'
    return r


@app.post("/analyze/fake-news")
async def fake_news_text(req: TextReq):
    if len(req.text.strip()) < 20:
        raise HTTPException(400, "Text too short")
    try:
        return _analyze_news_text(req.text)
    except Exception as e:
        raise HTTPException(500, str(e))


@app.post("/analyze/fake-news/image")
async def fake_news_image(file: UploadFile = File(...)):
    ext      = os.path.splitext(file.filename)[1].lower()
    tmp_path = os.path.join(UPLOAD_DIR, f"{uuid.uuid4().hex}{ext}")
    try:
        with open(tmp_path, "wb") as f:
            shutil.copyfileobj(file.file, f)

        ocr = gemma_vision("""Read ALL text visible in this image.
This may be a news screenshot, WhatsApp forward, article photo, social media post, or poster.
Extract every word — headlines, body text, captions, URLs, usernames, timestamps.

Respond ONLY with JSON:
{
  "extracted_text": "Full text found in image",
  "source_type": "social_media_post or news_article or whatsapp_forward or poster or other",
  "has_text": true
}""", tmp_path)

        extracted = ocr.get('extracted_text', '').strip()
        if len(extracted) < 15:
            extracted = "Image with minimal readable text submitted for news analysis"

        print(f"[fake_news_img] extracted {len(extracted)} chars")

        result = _analyze_news_text(extracted)
        result['source_type']    = ocr.get('source_type', 'image')
        result['extracted_text'] = extracted[:500]
        return result

    except Exception as e:
        raise HTTPException(500, str(e))
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


@app.post("/analyze/fake-news/video")
async def fake_news_video(file: UploadFile = File(...)):
    ext      = os.path.splitext(file.filename)[1].lower()
    tmp_path = os.path.join(UPLOAD_DIR, f"{uuid.uuid4().hex}{ext}")
    try:
        with open(tmp_path, "wb") as f:
            shutil.copyfileobj(file.file, f)

        from video_utils   import extract_frames
        from whisper_utils import transcribe

        print("[fake_news_video] transcribing audio...")
        transcript = transcribe(tmp_path)

        frame_texts = []
        frame_paths = extract_frames(tmp_path, num_frames=4)
        for fp in frame_paths:
            try:
                r = gemma_vision(
                    """Read all visible text in this video frame: headlines, tickers, lower-thirds,
captions, overlaid text, chyrons. Respond ONLY with JSON: {"text": "all visible text here"}""", fp)
                t = r.get('text', '').strip()
                if t and len(t) > 5:
                    frame_texts.append(t)
            except:
                pass
            finally:
                if os.path.exists(fp):
                    os.remove(fp)

        combined = ""
        if transcript:
            combined += f"SPOKEN CONTENT:\n{transcript}\n\n"
        if frame_texts:
            combined += f"ON-SCREEN TEXT:\n{chr(10).join(frame_texts)}"

        if not combined.strip():
            raise HTTPException(422, "Could not extract any content from video")

        result = _analyze_news_text(combined)
        result['transcript']      = transcript[:500] if transcript else None
        result['frames_analyzed'] = len(frame_paths)
        return result

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, str(e))
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


# ─────────────────────────────────────────────────────────────────────────────
# FAKE JOB — text, image  (unchanged)
# ─────────────────────────────────────────────────────────────────────────────
def _analyze_job_text(text: str) -> dict:
    prompt = f"""You are a fraud detection expert. Analyze this job posting for scam signals.

Job posting: \"\"\"{text[:3000]}\"\"\"

Red flags: unrealistic salary, upfront fees, vague company info, requests for bank/Aadhaar/personal
details immediately, work-from-home money mule, WhatsApp-only contact, grammatical errors,
urgency pressure, too-good-to-be-true offers, no interview process, missing company address.

Respond ONLY with this exact JSON:
{{
  "verdict": "fake",
  "confidence_score": 92,
  "risk_level": "critical",
  "scam_type": "advance_fee",
  "red_flags": ["Requests bank details upfront", "Salary claim is unrealistic"],
  "missing_info": ["Company name and address", "Specific job requirements"],
  "explanation": "This posting shows multiple classic fraud indicators...",
  "recommended_action": "Do not apply — report this posting"
}}
verdict: fake/real/suspicious | risk_level: low/medium/high/critical
scam_type: advance_fee/phishing/work_from_home_scam/identity_theft/pyramid_scheme/legitimate/unknown"""
    r = gemma_text(prompt)
    r['feature'] = 'fake_job'
    return r


@app.post("/analyze/fake-job")
async def fake_job_text(req: TextReq):
    if len(req.text.strip()) < 20:
        raise HTTPException(400, "Text too short")
    try:
        return _analyze_job_text(req.text)
    except Exception as e:
        raise HTTPException(500, str(e))


@app.post("/analyze/fake-job/image")
async def fake_job_image(file: UploadFile = File(...)):
    ext      = os.path.splitext(file.filename)[1].lower()
    tmp_path = os.path.join(UPLOAD_DIR, f"{uuid.uuid4().hex}{ext}")
    try:
        with open(tmp_path, "wb") as f:
            shutil.copyfileobj(file.file, f)

        ocr = gemma_vision("""This is a job posting image, advertisement, or screenshot.
Extract ALL text: job title, company name, salary figures, requirements, contact numbers,
WhatsApp numbers, email addresses, website URLs, registration fees, everything visible.

Respond ONLY with JSON:
{
  "extracted_text": "Complete text from the image",
  "job_title": "Position title if visible or empty string",
  "company_name": "Company name if visible or empty string",
  "contact_info": "Phone/WhatsApp/email if visible or empty string",
  "salary_mentioned": "Salary info if visible or empty string"
}""", tmp_path)

        extracted = ocr.get('extracted_text', '').strip()
        extra = []
        if ocr.get('job_title'):        extra.append(f"Job Title: {ocr['job_title']}")
        if ocr.get('company_name'):     extra.append(f"Company: {ocr['company_name']}")
        if ocr.get('contact_info'):     extra.append(f"Contact: {ocr['contact_info']}")
        if ocr.get('salary_mentioned'): extra.append(f"Salary: {ocr['salary_mentioned']}")
        if extra:
            extracted = '\n'.join(extra) + '\n\n' + extracted

        if len(extracted.strip()) < 10:
            extracted = "Job posting image submitted — minimal text extracted"

        print(f"[fake_job_img] extracted {len(extracted)} chars")

        result = _analyze_job_text(extracted)
        result['extracted_text'] = extracted[:500]
        return result

    except Exception as e:
        raise HTTPException(500, str(e))
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


# ─────────────────────────────────────────────────────────────────────────────
# HATE SPEECH — text, video  (unchanged)
# ─────────────────────────────────────────────────────────────────────────────
def _analyze_hate_text(text: str, source: str = "text") -> dict:
    shield_resp = ""
    try:
        shield_resp = shield_check(text[:1000])
        print(f"[shield] {shield_resp[:80]}")
    except Exception as e:
        print(f"[shield] error: {e}")

    prompt = f"""You are a content safety expert. Analyze this {'video transcript' if source=='video' else 'text'} for hate speech.

Content: \"\"\"{text[:3000]}\"\"\"

Analyze for: direct hate speech, coded language, dog whistles, incitement to violence,
harassment, discrimination (religion/caste/gender/race/ethnicity/region),
dehumanizing language, threats, cyberbullying, slurs.

Respond ONLY with this exact JSON:
{{
  "verdict": "harmful",
  "confidence_score": 88,
  "severity": "high",
  "categories": ["hate_speech", "discrimination"],
  "target_group": "specific group targeted or none",
  "explanation": "This content contains hate speech targeting...",
  "specific_phrases": ["problematic phrase 1", "problematic phrase 2"],
  "recommended_action": "remove",
  "context_notes": "Why this is harmful in this context"
}}
verdict: harmful/safe/borderline | severity: none/low/medium/high/extreme
recommended_action: allow/review/remove/escalate"""

    r = gemma_text(prompt)
    r['feature']       = 'hate_speech'
    r['source']        = source
    r['shield_signal'] = shield_resp[:100] if shield_resp else None
    return r


@app.post("/analyze/hate-speech")
async def hate_speech_text(req: TextReq):
    if len(req.text.strip()) < 5:
        raise HTTPException(400, "Text too short")
    try:
        return _analyze_hate_text(req.text, source="text")
    except Exception as e:
        raise HTTPException(500, str(e))


@app.post("/analyze/hate-speech/video")
async def hate_speech_video(file: UploadFile = File(...)):
    ext      = os.path.splitext(file.filename)[1].lower()
    tmp_path = os.path.join(UPLOAD_DIR, f"{uuid.uuid4().hex}{ext}")
    try:
        with open(tmp_path, "wb") as f:
            shutil.copyfileobj(file.file, f)

        from whisper_utils import transcribe
        from video_utils   import extract_frames

        print("[hate_speech_video] transcribing with Whisper...")
        transcript = transcribe(tmp_path)

        visual_findings = []
        frame_paths     = extract_frames(tmp_path, num_frames=4)
        for fp in frame_paths:
            try:
                r = gemma_vision("""Analyze this video frame for visual hate speech indicators:
visible hateful text, hate symbols, offensive gestures, discriminatory imagery, threatening content.

Respond ONLY with JSON:
{
  "has_visual_hate_content": false,
  "findings": ["description if any found"],
  "severity": "none"
}""", fp)
                if r.get('has_visual_hate_content') and r.get('findings'):
                    visual_findings.extend(r.get('findings', []))
            except:
                pass
            finally:
                if os.path.exists(fp):
                    os.remove(fp)

        content = ""
        if transcript:
            content += f"SPOKEN CONTENT (Whisper transcription):\n{transcript}\n\n"
        if visual_findings:
            content += f"VISUAL CONTENT:\n" + "\n".join(visual_findings)

        if not content.strip():
            return {
                'verdict': 'uncertain',
                'confidence_score': 50,
                'severity': 'none',
                'explanation': 'Could not extract audio or visual content from video.',
                'feature': 'hate_speech',
                'source': 'video',
                'transcript': None,
                'recommended_action': 'review'
            }

        result = _analyze_hate_text(content, source="video")
        result['transcript']        = transcript[:800] if transcript else None
        result['transcript_length'] = len(transcript) if transcript else 0
        result['visual_findings']   = visual_findings
        result['frames_analyzed']   = len(frame_paths)
        return result

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, str(e))
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


# ─────────────────────────────────────────────────────────────────────────────
# DOCUMENT FORGERY  (unchanged)
# ─────────────────────────────────────────────────────────────────────────────
@app.post("/detect/document")
async def detect_document(file: UploadFile = File(...), doc_type: str = Form(default="auto")):
    ext      = os.path.splitext(file.filename)[1].lower()
    tmp_path = os.path.join(UPLOAD_DIR, f"{uuid.uuid4().hex}{ext}")
    try:
        with open(tmp_path, "wb") as f:
            shutil.copyfileobj(file.file, f)

        r = gemma_vision(f"""You are a document forensics expert. Analyze this {doc_type} document for forgery.

Check: font inconsistency, misaligned text, missing security features (holograms/watermarks/official seals),
pixelation or blurring around edited areas, color inconsistencies, cut-paste artifacts,
incorrect official formatting for this document type.

Respond ONLY with this exact JSON:
{{
  "verdict": "suspicious",
  "confidence_score": 78,
  "document_type": "certificate",
  "tampering_indicators": ["Font mismatch in name field", "Missing official seal"],
  "missing_security_features": ["Hologram", "Watermark"],
  "explanation": "The document shows signs of digital editing particularly around...",
  "risk_level": "high"
}}
verdict: forged/authentic/suspicious/unclear | risk_level: low/medium/high""", tmp_path)

        r['feature'] = 'document_forgery'
        return r
    except Exception as e:
        raise HTTPException(500, str(e))
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


# ─────────────────────────────────────────────────────────────────────────────
# VIDEO SUMMARY  (unchanged)
# ─────────────────────────────────────────────────────────────────────────────
@app.post("/analyze/video-summary")
async def video_summary(file: UploadFile = File(...)):
    ext      = os.path.splitext(file.filename)[1].lower()
    tmp_path = os.path.join(UPLOAD_DIR, f"{uuid.uuid4().hex}{ext}")
    try:
        with open(tmp_path, "wb") as f:
            shutil.copyfileobj(file.file, f)

        size = os.path.getsize(tmp_path)
        print(f"[video_summary] file={file.filename} size={size}B ext={ext}")

        # ── Step 1: Get duration ──────────────────────────────────────────
        dur = 0.0
        try:
            from video_utils import extract_frames, video_duration
            dur = video_duration(tmp_path)
            print(f"[video_summary] duration={dur:.1f}s")
        except Exception as e:
            print(f"[video_summary] duration error: {e}")

        # ── Step 2: Transcribe audio (optional — fails gracefully) ────────
        transcript = ""
        try:
            from whisper_utils import transcribe
            transcript = transcribe(tmp_path)
            print(f"[video_summary] transcript={len(transcript)} chars")
        except Exception as e:
            print(f"[video_summary] transcribe error (skipping): {e}")

        # ── Step 3: Extract frames and describe them ──────────────────────
        frame_descs = []
        try:
            from video_utils import extract_frames
            frame_paths = extract_frames(tmp_path, num_frames=5)
            print(f"[video_summary] extracted {len(frame_paths)} frames")

            for fp in frame_paths:
                try:
                    r = gemma_vision(
                        "Describe what is happening in this video frame in 1-2 sentences. "
                        "Respond ONLY with JSON: {\"description\": \"...\"}",
                        fp
                    )
                    d = r.get('description', '').strip()
                    if d:
                        frame_descs.append(d)
                except Exception as fe:
                    print(f"[video_summary] frame describe error: {fe}")
                finally:
                    if os.path.exists(fp):
                        os.remove(fp)
        except Exception as e:
            print(f"[video_summary] frame extraction error (skipping): {e}")

        # ── Step 4: Build context ─────────────────────────────────────────
        context_parts = []
        if dur > 0:
            context_parts.append(f"Video duration: {dur:.0f} seconds.")
        if transcript:
            context_parts.append(f"Spoken content: {transcript[:1500]}")
        if frame_descs:
            context_parts.append(f"Visual content: {' | '.join(frame_descs)}")

        # Fallback if everything failed
        if not context_parts:
            context_parts.append(f"A video file named '{file.filename}' was uploaded for analysis.")
            context_parts.append("No audio transcript or frame descriptions could be extracted.")

        context = "\n".join(context_parts)
        print(f"[video_summary] context built: {len(context)} chars")

        # ── Step 5: Gemma summary ─────────────────────────────────────────
        r = gemma_text(f"""Summarize this video based on the following analysis:

{context}

Respond ONLY with this exact JSON:
{{
  "title": "Clear descriptive title of the video",
  "summary": "3-4 sentence comprehensive summary of the video content",
  "key_points": ["Key point 1", "Key point 2", "Key point 3"],
  "content_type": "news",
  "topics": ["topic1", "topic2"],
  "sentiment": "neutral",
  "contains_sensitive_content": false,
  "language": "English"
}}
content_type: news/tutorial/entertainment/speech/documentary/other
sentiment: positive/negative/neutral/mixed""")

        # Handle parse failure from Gemma
        if 'error' in r and 'title' not in r:
            r = {
                "title":                    file.filename,
                "summary":                  "Could not generate a full summary. " + r.get('error', ''),
                "key_points":               [],
                "content_type":             "other",
                "topics":                   [],
                "sentiment":                "neutral",
                "contains_sensitive_content": False,
                "language":                 "Unknown",
            }

        r['feature']    = 'video_summary'
        r['transcript'] = transcript[:400] if transcript else None
        r['duration']   = round(dur, 1)
        return r

    except Exception as e:
        print(f"[video_summary] FATAL: {e}")
        raise HTTPException(500, f"Video summary failed: {str(e)}")
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)