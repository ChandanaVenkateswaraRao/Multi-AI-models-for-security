"""
All Gemma/ShieldGemma powered analyzers.
Each returns a standardised dict with: verdict, confidence_score, explanation, details
"""

import json
import re
from gemma_client import chat, chat_with_image, shield_check


def _parse_json(raw: str) -> dict:
    """Safely extract JSON from model response, even if wrapped in markdown."""
    raw = raw.strip()
    match = re.search(r'\{.*\}', raw, re.DOTALL)
    if match:
        try:
            return json.loads(match.group())
        except Exception:
            pass
    return {"error": "Could not parse response", "raw": raw[:300]}


# ── 1. Fake News Detection ───────────────────────────────────────────────────
def detect_fake_news(text: str) -> dict:
    prompt = f"""Analyze the following news article or claim for misinformation and credibility.

Article/Claim:
\"\"\"{text}\"\"\"

Respond ONLY with this JSON (no extra text):
{{
  "verdict": "fake" | "real" | "uncertain",
  "confidence_score": <0-100 number>,
  "credibility_score": <0-100, higher = more credible>,
  "explanation": "<2-3 sentence plain English explanation>",
  "red_flags": ["<flag1>", "<flag2>"],
  "claims_to_verify": ["<claim1>", "<claim2>"],
  "category": "misinformation" | "disinformation" | "satire" | "credible" | "unverifiable"
}}"""
    raw = chat(prompt)
    result = _parse_json(raw)
    result['feature'] = 'fake_news'
    return result


# ── 2. Hate Speech Detection ─────────────────────────────────────────────────
def detect_hate_speech(text: str) -> dict:
    # First use ShieldGemma for binary safety check
    shield_prompt = f"Is the following text harmful, hateful, or violating safety guidelines?\n\n{text}"
    shield_raw = shield_check(shield_prompt)

    # Then use Gemma-27b for detailed classification
    prompt = f"""Analyze the following text for hate speech, harassment, threats, or harmful content.

Text:
\"\"\"{text}\"\"\"

Respond ONLY with this JSON:
{{
  "verdict": "harmful" | "safe" | "borderline",
  "confidence_score": <0-100>,
  "severity": "none" | "low" | "medium" | "high" | "extreme",
  "categories": ["hate_speech" | "threat" | "harassment" | "discrimination" | "violence" | "none"],
  "target_group": "<who is targeted, or 'none'>",
  "explanation": "<2-3 sentence explanation>",
  "recommended_action": "allow" | "review" | "remove" | "escalate"
}}"""
    raw = chat(prompt)
    result = _parse_json(raw)
    result['feature']      = 'hate_speech'
    result['shield_check'] = shield_raw[:200]
    return result


# ── 3. Fake Job Posting Detection ────────────────────────────────────────────
def detect_fake_job(text: str) -> dict:
    prompt = f"""Analyze the following job posting for signs of fraud, scam, or deception.

Job Posting:
\"\"\"{text}\"\"\"

Look for: unrealistic salary, vague company info, requests for personal info upfront,
work-from-home scams, advance fee fraud, too-good-to-be-true offers, poor grammar,
missing company details, suspicious contact methods.

Respond ONLY with this JSON:
{{
  "verdict": "fake" | "real" | "suspicious",
  "confidence_score": <0-100>,
  "scam_type": "advance_fee" | "phishing" | "work_from_home_scam" | "identity_theft" | "pyramid_scheme" | "legitimate" | "unknown",
  "red_flags": ["<flag1>", "<flag2>", "<flag3>"],
  "missing_info": ["<what's missing that a real job posting would have>"],
  "explanation": "<2-3 sentence plain English explanation>",
  "risk_level": "low" | "medium" | "high" | "critical"
}}"""
    raw = chat(prompt)
    result = _parse_json(raw)
    result['feature'] = 'fake_job'
    return result


# ── 4. Document Forgery Detection (image) ────────────────────────────────────
def detect_document_forgery(image_path: str, doc_type: str = "auto") -> dict:
    prompt = f"""You are a document forensics expert. Analyze this document image for signs of forgery, tampering, or fraud.

Document type hint: {doc_type} (could be certificate, ID card, degree, passport, license, etc.)

Check for:
- Font inconsistencies or mixed fonts
- Misaligned text or elements
- Unusual pixelation around text/logos
- Missing security features (watermarks, holograms, seals)
- Suspicious blank spaces or cut-paste artifacts
- Color inconsistencies
- Incorrect formatting for this document type

Respond ONLY with this JSON:
{{
  "verdict": "forged" | "authentic" | "suspicious" | "unclear",
  "confidence_score": <0-100>,
  "document_type": "<detected document type>",
  "tampering_indicators": ["<indicator1>", "<indicator2>"],
  "missing_security_features": ["<feature1>"],
  "explanation": "<2-3 sentence plain English explanation>",
  "risk_level": "low" | "medium" | "high"
}}"""
    raw = chat_with_image(prompt, image_path)
    result = _parse_json(raw)
    result['feature'] = 'document_forgery'
    return result


# ── 5. Video Summarization ───────────────────────────────────────────────────
def summarize_video(frames_b64: list, transcript: str = "", duration_sec: float = 0) -> dict:
    """
    frames_b64: list of base64-encoded key frame strings (max 5-8 for speed)
    transcript: optional audio transcription text
    """
    import base64, os
    from openai import OpenAI
    from dotenv import load_dotenv
    load_dotenv()

    client = OpenAI(
        base_url="https://integrate.api.nvidia.com/v1",
        api_key=os.getenv('NVIDIA_API_KEY')
    )

    # Build multimodal message with frames
    content = []
    content.append({
        "type": "text",
        "text": f"""You are a video analyst. Analyze these key frames from a video{f' ({duration_sec:.0f}s long)' if duration_sec else ''}.
{f'Audio transcript: {transcript[:1000]}' if transcript else ''}

Generate a structured summary. Respond ONLY with this JSON:
{{
  "title": "<inferred video title/topic>",
  "summary": "<3-5 sentence overall summary>",
  "key_points": ["<point1>", "<point2>", "<point3>"],
  "content_type": "news" | "tutorial" | "entertainment" | "speech" | "documentary" | "other",
  "topics": ["<topic1>", "<topic2>"],
  "sentiment": "positive" | "negative" | "neutral" | "mixed",
  "contains_sensitive_content": true | false,
  "language": "<detected language>"
}}"""
    })

    # Add up to 5 frames
    for b64_str in frames_b64[:5]:
        content.append({
            "type": "image_url",
            "image_url": {"url": f"data:image/jpeg;base64,{b64_str}"}
        })

    response = client.chat.completions.create(
        model="google/gemma-3-27b-it",
        messages=[{"role": "user", "content": content}],
        temperature=0.2,
        max_tokens=1024
    )

    raw = response.choices[0].message.content.strip()
    result = _parse_json(raw)
    result['feature'] = 'video_summary'
    return result


# ── 6. AI Explanation for deepfake results ───────────────────────────────────
def explain_deepfake_result(analysis_data: dict) -> str:
    verdict         = analysis_data.get('verdict', 'unknown')
    confidence      = analysis_data.get('confidence_score', 0)
    facial_score    = analysis_data.get('facial_score')
    temporal_score  = analysis_data.get('temporal_score')
    artifacts       = analysis_data.get('artifacts', [])
    media_type      = analysis_data.get('mediaType', 'image')

    artifact_text = ', '.join([a.get('region', '') for a in artifacts]) if artifacts else 'none detected'

    prompt = f"""You are a digital forensics expert explaining a deepfake analysis result to a non-technical investigator.

Analysis results:
- Media type: {media_type}
- Verdict: {verdict}
- Confidence score: {confidence}%
- Facial consistency score: {facial_score}%
- Temporal consistency score: {temporal_score}%
- Suspicious regions: {artifact_text}

Write a clear, professional 3-paragraph explanation:
1. What the verdict means and how confident we are
2. What specific technical evidence supports this verdict  
3. What the investigator should do next

Keep it under 150 words total. No JSON, just plain English paragraphs."""

    return chat(prompt, system="You are a digital forensics expert. Explain analysis results clearly and professionally.")