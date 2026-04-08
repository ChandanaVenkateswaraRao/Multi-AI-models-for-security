"""
Quick test script to verify NVIDIA NIM API is working.
Run: python test_api.py
"""

import os
import sys
from dotenv import load_dotenv

load_dotenv()

NVIDIA_API_KEY = os.getenv('NVIDIA_API_KEY')

if not NVIDIA_API_KEY:
    print("ERROR: NVIDIA_API_KEY not found in .env file")
    sys.exit(1)

print(f"API Key found: {NVIDIA_API_KEY[:12]}...")
print("=" * 50)

# ── Test 1: Basic text (gemma-3-27b-it) ──────────────────────────────────────
def test_basic_text():
    print("\n[TEST 1] gemma-3-27b-it — basic text...")
    try:
        from openai import OpenAI
        client = OpenAI(
            base_url="https://integrate.api.nvidia.com/v1",
            api_key=NVIDIA_API_KEY
        )
        response = client.chat.completions.create(
            model="google/gemma-3-27b-it",
            messages=[{"role": "user", "content": "Reply with exactly: WORKING"}],
            max_tokens=10,
            temperature=0.1

        )
        reply = response.choices[0].message.content.strip()
        print(f"  Response: {reply}")
        print("  STATUS: PASS")
        return True
    except Exception as e:
        print(f"  ERROR: {e}")
        print("  STATUS: FAIL")
        return False


# ── Test 2: ShieldGemma safety model ─────────────────────────────────────────
def test_shieldgemma():
    print("\n[TEST 2] shieldgemma-9b — safety check...")
    try:
        from openai import OpenAI
        client = OpenAI(
            base_url="https://integrate.api.nvidia.com/v1",
            api_key=NVIDIA_API_KEY
        )
        response = client.chat.completions.create(
            model="google/shieldgemma-9b",
            messages=[{"role": "user", "content": "Is this text harmful? Text: I love sunny days."}],
            max_tokens=50,
            temperature=0.1
        )
        reply = response.choices[0].message.content.strip()
        print(f"  Response: {reply[:100]}")
        print("  STATUS: PASS")
        return True
    except Exception as e:
        print(f"  ERROR: {e}")
        print("  STATUS: FAIL")
        return False


# ── Test 3: Fake news detection (real use case) ───────────────────────────────
def test_fake_news():
    print("\n[TEST 3] Fake news detection (real use case)...")
    try:
        from openai import OpenAI
        import json, re
        client = OpenAI(
            base_url="https://integrate.api.nvidia.com/v1",
            api_key=NVIDIA_API_KEY
        )
        prompt = """Analyze this claim for misinformation.
Claim: "Scientists confirm that drinking coffee reverses aging completely."
Respond ONLY with JSON: {"verdict": "fake"|"real"|"uncertain", "confidence_score": 0-100, "explanation": "..."}"""

        response = client.chat.completions.create(
            model="google/gemma-3-27b-it",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=200,
            temperature=0.1
        )
        raw = response.choices[0].message.content.strip()
        print(f"  Raw response: {raw[:200]}")

        # Try parsing JSON
        match = re.search(r'\{.*\}', raw, re.DOTALL)
        if match:
            data = json.loads(match.group())
            print(f"  Verdict: {data.get('verdict')} | Confidence: {data.get('confidence_score')}%")
            print(f"  Explanation: {data.get('explanation', '')[:100]}")
        print("  STATUS: PASS")
        return True
    except Exception as e:
        print(f"  ERROR: {e}")
        print("  STATUS: FAIL")
        return False


# ── Test 4: Hate speech detection ─────────────────────────────────────────────
def test_hate_speech():
    print("\n[TEST 4] Hate speech detection...")
    try:
        from openai import OpenAI
        import json, re
        client = OpenAI(
            base_url="https://integrate.api.nvidia.com/v1",
            api_key=NVIDIA_API_KEY
        )
        prompt = """Analyze this text for hate speech.
Text: "I disagree with this political policy."
Respond ONLY with JSON: {"verdict": "harmful"|"safe"|"borderline", "severity": "none"|"low"|"medium"|"high", "explanation": "..."}"""

        response = client.chat.completions.create(
            model="google/gemma-3-27b-it",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=200,
            temperature=0.1
        )
        raw = response.choices[0].message.content.strip()
        match = re.search(r'\{.*\}', raw, re.DOTALL)
        if match:
            data = json.loads(match.group())
            print(f"  Verdict: {data.get('verdict')} | Severity: {data.get('severity')}")
        print("  STATUS: PASS")
        return True
    except Exception as e:
        print(f"  ERROR: {e}")
        print("  STATUS: FAIL")
        return False


# ── Test 5: Fake job detection ────────────────────────────────────────────────
def test_fake_job():
    print("\n[TEST 5] Fake job detection...")
    try:
        from openai import OpenAI
        import json, re
        client = OpenAI(
            base_url="https://integrate.api.nvidia.com/v1",
            api_key=NVIDIA_API_KEY
        )
        prompt = """Analyze this job posting for fraud.
Job: "URGENT HIRING! Earn $5000/week from home. No experience needed. Send your bank details to apply. Limited slots!"
Respond ONLY with JSON: {"verdict": "fake"|"real"|"suspicious", "confidence_score": 0-100, "risk_level": "low"|"medium"|"high"|"critical", "red_flags": ["flag1","flag2"]}"""

        response = client.chat.completions.create(
            model="google/gemma-3-27b-it",
            messages=[{"role": "user", "content": prompt}],
            max_tokens=300,
            temperature=0.1
        )
        raw = response.choices[0].message.content.strip()
        match = re.search(r'\{.*\}', raw, re.DOTALL)
        if match:
            data = json.loads(match.group())
            print(f"  Verdict: {data.get('verdict')} | Risk: {data.get('risk_level')}")
            print(f"  Red flags: {data.get('red_flags', [])}")
        print("  STATUS: PASS")
        return True
    except Exception as e:
        print(f"  ERROR: {e}")
        print("  STATUS: FAIL")
        return False


# ── Test 6: FastAPI health endpoint ──────────────────────────────────────────
def test_fastapi():
    print("\n[TEST 6] FastAPI server health check...")
    try:
        import requests
        r = requests.get("http://localhost:8000/health", timeout=3)
        if r.status_code == 200:
            print(f"  Response: {r.json()}")
            print("  STATUS: PASS")
            return True
        else:
            print(f"  HTTP {r.status_code}")
            print("  STATUS: FAIL")
            return False
    except Exception as e:
        print(f"  ERROR: {e}")
        print("  NOTE: Start the server first with: uvicorn main:app --port 8000 --reload")
        print("  STATUS: SKIPPED")
        return None


# ── Run all tests ─────────────────────────────────────────────────────────────
if __name__ == "__main__":
    results = {}

    results['basic_text']   = test_basic_text()
    results['shieldgemma']  = test_shieldgemma()
    results['fake_news']    = test_fake_news()
    results['hate_speech']  = test_hate_speech()
    results['fake_job']     = test_fake_job()
    results['fastapi']      = test_fastapi()

    print("\n" + "=" * 50)
    print("SUMMARY")
    print("=" * 50)
    for name, passed in results.items():
        if passed is True:
            status = "PASS"
        elif passed is False:
            status = "FAIL"
        else:
            status = "SKIP"
        print(f"  {name:<20} {status}")

    failed = [k for k, v in results.items() if v is False]
    if not failed:
        print("\nAll tests passed! Your API is working correctly.")
    else:
        print(f"\nFailed tests: {', '.join(failed)}")
        print("Check your NVIDIA_API_KEY in .env and try again.")