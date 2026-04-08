"""
test_custom.py
Run this from inside your python_service/ folder to verify everything works:

    cd python_service
    python test_custom.py

It checks:
  1. All required files exist
  2. model.py imports correctly
  3. deepfake_video_model.pth loads without errors
  4. custom_detector.py can be imported
  5. A dummy inference pass works (no GPU required)
"""

import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

print("=" * 55)
print("  TruthShield — custom_detector diagnostic")
print("=" * 55)

# ── 1. File existence ─────────────────────────────────────────────
REQUIRED = [
    "model.py",
    "gradcam.py",
    "custom_detector.py",
    "deepfake_video_model.pth",
    "gemma_client.py",
    "video_utils.py",
    "whisper_utils.py",
    "main.py",
]

print("\n[1] Checking required files...")
all_ok = True
for f in REQUIRED:
    exists = os.path.exists(f)
    status = "✓" if exists else "✗ MISSING"
    print(f"    {status}  {f}")
    if not exists:
        all_ok = False

if not all_ok:
    print("\n✗ Some files are missing. Fix before continuing.")
    sys.exit(1)

# ── 2. model.py import ────────────────────────────────────────────
print("\n[2] Importing DeepfakeVideoModel from model.py...")
try:
    from model import DeepfakeVideoModel
    print("    ✓ Import OK")
except Exception as e:
    print(f"    ✗ Import failed: {e}")
    sys.exit(1)

# ── 3. Load .pth weights ──────────────────────────────────────────
print("\n[3] Loading deepfake_video_model.pth...")
try:
    import torch
    model = DeepfakeVideoModel(hidden_size=256, pretrained=False)
    state = torch.load("deepfake_video_model.pth", map_location="cpu")
    model.load_state_dict(state)
    model.eval()
    total_params = sum(p.numel() for p in model.parameters())
    print(f"    ✓ Loaded OK — {total_params:,} parameters")
except Exception as e:
    print(f"    ✗ Load failed: {e}")
    sys.exit(1)

# ── 4. GradCAM import ─────────────────────────────────────────────
print("\n[4] Importing GradCAM from gradcam.py...")
try:
    from gradcam import GradCAM, overlay_heatmap
    print("    ✓ Import OK")
except Exception as e:
    print(f"    ✗ Import failed: {e}")
    sys.exit(1)

# ── 5. Dummy inference (no real image needed) ─────────────────────
print("\n[5] Running dummy inference (8 frames, 224×224)...")
try:
    import torch
    dummy = torch.zeros(1, 8, 3, 224, 224)   # batch=1, seq=8
    with torch.no_grad():
        out   = model(dummy)
        probs = torch.nn.functional.softmax(out, dim=1)
    print(f"    ✓ Output shape: {out.shape}  probs: {probs[0].tolist()}")
except Exception as e:
    print(f"    ✗ Inference failed: {e}")
    sys.exit(1)

# ── 6. custom_detector import ─────────────────────────────────────
print("\n[6] Importing custom_detector...")
try:
    import custom_detector
    print("    ✓ Import OK")
    print(f"    MODEL_PATH = {custom_detector.MODEL_PATH}")
except Exception as e:
    print(f"    ✗ Import failed: {e}")
    sys.exit(1)

# ── Done ──────────────────────────────────────────────────────────
print("\n" + "=" * 55)
print("  ALL CHECKS PASSED ✓")
print("  Your custom model is ready to use.")
print("  Start the server:  uvicorn main:app --port 8000 --reload")
print("=" * 55)