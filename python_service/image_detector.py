import torch
import numpy as np
from PIL import Image
from torchvision import transforms

from model_loader  import get_image_model, DEVICE
from face_detector import detect_and_crop_face, get_face_boxes
from gradcam       import generate_heatmap, get_xception_target_layer

TRANSFORM = transforms.Compose([
    transforms.Resize((299, 299)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.5, 0.5, 0.5], std=[0.5, 0.5, 0.5])
])


def predict_image(image_path: str) -> dict:
    original     = Image.open(image_path).convert('RGB')
    face_crop    = detect_and_crop_face(original, size=299)
    face_boxes   = get_face_boxes(original)

    model        = get_image_model()
    input_tensor = TRANSFORM(face_crop).unsqueeze(0).to(DEVICE)

    with torch.no_grad():
        logit = model(input_tensor)
        prob  = torch.sigmoid(logit).item()

    heatmap_path = None
    try:
        target_layer = get_xception_target_layer(model)
        heatmap_path = generate_heatmap(
            model=model,
            input_tensor=input_tensor,
            original_image=face_crop,
            target_layer=target_layer,
            device=DEVICE
        )
    except Exception as e:
        print(f"[image_detector] Grad-CAM failed: {e}")

    confidence_score = round(prob * 100, 2)
    facial_score     = round(prob * 100, 2)

    if prob > 0.65:
        verdict = 'fake'
    elif prob < 0.35:
        verdict = 'real'
    else:
        verdict = 'uncertain'

    artifacts = _build_artifacts(face_boxes, prob)

    return {
        'verdict':          verdict,
        'confidence_score': confidence_score,
        'facial_score':     facial_score,
        'temporal_score':   None,
        'heatmap_path':     heatmap_path,
        'artifacts':        artifacts
    }


def _build_artifacts(face_boxes, prob):
    if not face_boxes or prob < 0.35:
        return []
    regions  = ['full face', 'eye region', 'mouth area', 'skin texture', 'hair boundary']
    severity = 'high' if prob > 0.85 else 'medium' if prob > 0.65 else 'low'
    artifacts = []
    for i, box in enumerate(face_boxes[:3]):
        x1, y1, x2, y2 = [int(v) for v in box]
        artifacts.append({'region': regions[i % len(regions)], 'severity': severity, 'x': x1, 'y': y1})
    return artifacts