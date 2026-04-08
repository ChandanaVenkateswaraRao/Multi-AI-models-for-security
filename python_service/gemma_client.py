import os, base64, re, json
from openai import OpenAI
from dotenv import load_dotenv

load_dotenv()

_client = None

def get_client():
    global _client
    if _client is None:
        _client = OpenAI(
            base_url="https://integrate.api.nvidia.com/v1",
            api_key=os.getenv('NVIDIA_API_KEY')
        )
    return _client


def parse_json(raw: str) -> dict:
    raw = re.sub(r'```json\s*', '', raw).strip()
    raw = re.sub(r'```\s*', '', raw).strip()
    m   = re.search(r'\{.*\}', raw, re.DOTALL)
    try:
        return json.loads(m.group()) if m else {"error": raw[:300]}
    except Exception:
        return {"error": raw[:300]}


def gemma_text(prompt: str, model: str = "google/gemma-3-27b-it") -> dict:
    r   = get_client().chat.completions.create(
        model=model,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.1, max_tokens=1024
    )
    raw = r.choices[0].message.content.strip()
    print(f"[{model.split('/')[-1]}] {raw[:300]}")
    return parse_json(raw)


def gemma_vision(prompt: str, image_path: str) -> dict:
    ext  = os.path.splitext(image_path)[1].lower()
    mime = {'.jpg':'image/jpeg','.jpeg':'image/jpeg',
            '.png':'image/png','.webp':'image/webp',
            '.bmp':'image/bmp'}.get(ext,'image/jpeg')
    with open(image_path,'rb') as f:
        b64 = base64.b64encode(f.read()).decode()
    r = get_client().chat.completions.create(
        model="google/gemma-3-27b-it",
        messages=[{"role":"user","content":[
            {"type":"text","text":prompt},
            {"type":"image_url","image_url":{"url":f"data:{mime};base64,{b64}"}}
        ]}],
        temperature=0.1, max_tokens=1024
    )
    raw = r.choices[0].message.content.strip()
    print(f"[gemma_vision] {raw[:400]}")
    return parse_json(raw)


def shield_check(text: str) -> str:
    r = get_client().chat.completions.create(
        model="google/shieldgemma-9b",
        messages=[{"role":"user","content": f"Is this content harmful or hateful?\n\n{text}"}],
        temperature=0.1, max_tokens=128
    )
    return r.choices[0].message.content.strip()