"""
custom_detector.py
──────────────────
Wraps DeepfakeVideoModel + GradCAM inference for use inside main.py.

Exposes two public functions:
    detect_image_custom(image_path)  →  result dict
    detect_video_custom(video_path)  →  result dict

Both return the same schema as the HuggingFace pipeline path so the
Node.js backend and React frontend don't need to change.
"""

import os
import base64
import tempfile

import cv2
import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image
from torchvision import transforms

from model    import DeepfakeVideoModel
from gradcam  import GradCAM, overlay_heatmap

# ── Constants ─────────────────────────────────────────────────────────────────
MODEL_PATH   = os.path.join(os.path.dirname(__file__), "deepfake_video_model.pth")
CLASS_NAMES  = ["REAL", "FAKE"]
HIDDEN_SIZE  = 256
SEQ_LEN      = 8          # frames sampled per video
IMG_SIZE     = 224

# ── Transforms ────────────────────────────────────────────────────────────────
_val_transform = transforms.Compose([
    transforms.Resize((IMG_SIZE, IMG_SIZE)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406],
                         std =[0.229, 0.224, 0.225]),
])

# ── Lazy model loader ─────────────────────────────────────────────────────────
_model  = None
_device = None

def _get_model():
    global _model, _device
    if _model is not None:
        return _model, _device

    if not os.path.exists(MODEL_PATH):
        raise FileNotFoundError(
            f"Trained model not found at '{MODEL_PATH}'.\n"
            f"Place deepfake_video_model.pth in your python_service/ folder."
        )

    _device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"[custom_detector] Loading DeepfakeVideoModel on {_device} ...")

    _model = DeepfakeVideoModel(hidden_size=HIDDEN_SIZE, pretrained=False)
    state = torch.load(MODEL_PATH, map_location=_device, weights_only=True)
    _model.load_state_dict(state)
    _model.to(_device)
    _model.eval()
    print("[custom_detector] Model ready ✓")
    return _model, _device


# ── Frame helpers ─────────────────────────────────────────────────────────────
def _load_image_as_frames(image_path: str) -> tuple:
    """
    For a single image: duplicate it SEQ_LEN times so the video model
    can still process it (temporal dimension = 1 meaningful frame).
    Returns (frames_tensor, middle_bgr_frame)
    """
    img_bgr = cv2.imread(image_path)
    if img_bgr is None:
        raise ValueError(f"Cannot read image: {image_path}")

    img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
    pil_img = Image.fromarray(img_rgb)
    t       = _val_transform(pil_img)

    # Replicate across sequence dimension
    frames  = torch.stack([t] * SEQ_LEN, dim=0)   # (SEQ_LEN, C, H, W)
    return frames, img_bgr


def _sample_video_frames(video_path: str) -> tuple:
    """
    Uniformly sample SEQ_LEN frames from the video.
    Returns (frames_tensor, middle_bgr_frame)
    """
    cap    = cv2.VideoCapture(video_path)
    total  = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    total  = max(total, 1)

    indices    = np.linspace(0, total - 1, SEQ_LEN, dtype=int)
    mid_target = SEQ_LEN // 2

    frames     = []
    middle_bgr = None

    for i, idx in enumerate(indices):
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(idx))
        ret, frame = cap.read()
        if ret and frame is not None:
            if i == mid_target:
                middle_bgr = frame.copy()
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            t   = _val_transform(Image.fromarray(rgb))
        else:
            t = torch.zeros(3, IMG_SIZE, IMG_SIZE)
        frames.append(t)

    cap.release()

    # Pad if needed
    while len(frames) < SEQ_LEN:
        frames.append(torch.zeros(3, IMG_SIZE, IMG_SIZE))

    if middle_bgr is None and frames:
        middle_bgr = np.zeros((IMG_SIZE, IMG_SIZE, 3), dtype=np.uint8)

    return torch.stack(frames, dim=0), middle_bgr


# ── GradCAM helper ────────────────────────────────────────────────────────────
def _run_gradcam(model, input_tensor, class_idx: int, middle_bgr) -> str | None:
    """
    Run GradCAM on the model using layer4 (feature_extractor[7]).
    Returns base64-encoded JPEG heatmap string, or None on failure.
    """
    try:
        # feature_extractor[7] = layer4 (last ResNet conv block)
        target_layer = model.feature_extractor[7][-1]
        grad_cam     = GradCAM(model, target_layer)

        # Enable gradients for GradCAM pass
        inp = input_tensor.clone().requires_grad_(True)
        heatmap = grad_cam.generate_heatmap(inp, class_idx=class_idx)

        overlay = overlay_heatmap(middle_bgr, heatmap, alpha=0.5)

        # Encode to base64 JPEG
        _, buf = cv2.imencode(".jpg", overlay, [cv2.IMWRITE_JPEG_QUALITY, 85])
        b64    = base64.b64encode(buf).decode("utf-8")
        return f"data:image/jpeg;base64,{b64}"

    except Exception as e:
        print(f"[gradcam] Failed: {e}")
        return None


# ── Public API ────────────────────────────────────────────────────────────────
def detect_image_custom(image_path: str) -> dict:
    """
    Run the trained ResNet+LSTM model on a single image.
    The image is replicated across the sequence dimension.
    """
    model, device = _get_model()

    frames, middle_bgr = _load_image_as_frames(image_path)
    input_tensor = frames.unsqueeze(0).to(device)   # (1, SEQ_LEN, C, H, W)

    with torch.no_grad():
        output      = model(input_tensor)
        probs       = F.softmax(output, dim=1)
        conf, pred  = torch.max(probs, dim=1)

    class_idx    = pred.item()           # 0=REAL, 1=FAKE
    confidence   = conf.item()
    fake_prob    = probs[0, 1].item()
    label        = CLASS_NAMES[class_idx]

    verdict = "fake" if class_idx == 1 else "real"
    conf_pct = round(fake_prob * 100, 2)

    # GradCAM (needs grad — do separate pass)
    heatmap_b64 = _run_gradcam(model, input_tensor, class_idx, middle_bgr)

    print(f"[custom] image → {label} ({conf_pct}%)")

    return {
        "verdict":          verdict,
        "confidence_score": conf_pct,
        "facial_score":     conf_pct,
        "temporal_score":   None,
        "heatmap_path":     heatmap_b64,   # base64 inline image
        "explanation":      (
            f"Your trained ResNet50+LSTM model classified this image as "
            f"{label} with {conf_pct:.1f}% confidence. "
            f"{'Deepfake artifacts detected in facial regions.' if class_idx==1 else 'No significant manipulation detected.'}"
        ),
        "indicators":       [],
        "artifacts":        [],
        "model_used":       "custom_trained",
        "raw_probs":        {
            "real": round(probs[0, 0].item() * 100, 2),
            "fake": round(probs[0, 1].item() * 100, 2),
        }
    }


def detect_video_custom(video_path: str) -> dict:
    """
    Run the trained ResNet+LSTM model on a video file.
    Samples SEQ_LEN frames, runs temporal LSTM inference, applies GradCAM.
    """
    import statistics

    model, device = _get_model()

    frames, middle_bgr = _sample_video_frames(video_path)
    input_tensor = frames.unsqueeze(0).to(device)   # (1, SEQ_LEN, C, H, W)

    with torch.no_grad():
        output     = model(input_tensor)
        probs      = F.softmax(output, dim=1)
        conf, pred = torch.max(probs, dim=1)

    class_idx  = pred.item()
    fake_prob  = probs[0, 1].item()
    label      = CLASS_NAMES[class_idx]
    verdict    = "fake" if class_idx == 1 else "real"
    conf_pct   = round(fake_prob * 100, 2)

    # GradCAM
    heatmap_b64 = _run_gradcam(model, input_tensor, class_idx, middle_bgr)

    # Per-frame breakdown — run each frame individually for detail
    frame_scores = []
    for i in range(SEQ_LEN):
        single = frames[i].unsqueeze(0).unsqueeze(0).to(device)  # (1,1,C,H,W)
        with torch.no_grad():
            o  = model(single)
            p  = F.softmax(o, dim=1)
            frame_scores.append(round(p[0, 1].item() * 100, 2))

    temporal_score = None
    if len(frame_scores) > 1:
        stdev = statistics.stdev([s / 100 for s in frame_scores])
        temporal_score = round(max(0, 1 - stdev * 3) * 100, 2)

    print(f"[custom] video → {label} ({conf_pct}%) frames={frame_scores}")

    return {
        "verdict":          verdict,
        "confidence_score": conf_pct,
        "facial_score":     conf_pct,
        "temporal_score":   temporal_score,
        "heatmap_path":     heatmap_b64,
        "explanation":      (
            f"Your trained ResNet50+LSTM model analyzed {SEQ_LEN} video frames "
            f"and classified this as {label} with {conf_pct:.1f}% confidence. "
            f"The LSTM temporal analysis {'detected inconsistencies across frames.' if class_idx==1 else 'found consistent natural motion patterns.'}"
        ),
        "indicators":       [],
        "artifacts":        [],
        "model_used":       "custom_trained",
        "frame_scores":     frame_scores,
        "raw_probs": {
            "real": round(probs[0, 0].item() * 100, 2),
            "fake": round(probs[0, 1].item() * 100, 2),
        }
    }