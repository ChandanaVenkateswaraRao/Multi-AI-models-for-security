import torch
import numpy as np
from PIL import Image
from torchvision import transforms

from model_loader   import get_video_model, DEVICE
from frame_extractor import extract_frames
from face_detector  import detect_and_crop_face
from gradcam        import generate_heatmap

FRAME_TRANSFORM = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406],
                         std=[0.229, 0.224, 0.225])
])

NUM_FRAMES = 20


def predict_video(video_path: str) -> dict:
    frames = extract_frames(video_path, num_frames=NUM_FRAMES, resize=224)
    if not frames:
        raise ValueError("Could not extract any frames from video")

    cropped_frames = []
    for frame in frames:
        try:
            cropped = detect_and_crop_face(frame, size=224)
        except Exception:
            cropped = frame.resize((224, 224))
        cropped_frames.append(cropped)

    tensors = [FRAME_TRANSFORM(f) for f in cropped_frames]
    while len(tensors) < NUM_FRAMES:
        tensors.append(tensors[-1])
    tensors    = tensors[:NUM_FRAMES]
    seq_tensor = torch.stack(tensors).unsqueeze(0).to(DEVICE)

    model = get_video_model()
    with torch.no_grad():
        logit = model(seq_tensor)
        prob  = torch.sigmoid(logit).item()

    frame_scores   = _per_frame_scores(model, tensors)
    temporal_score = _temporal_consistency(frame_scores)

    heatmap_path  = None
    most_fake_idx = int(np.argmax(frame_scores))
    try:
        single_frame = tensors[most_fake_idx].unsqueeze(0).to(DEVICE)
        # feature_extractor is nn.Sequential — index 7 is layer4 in ResNeXt50
        target_layer = list(model.feature_extractor.children())[7][-1]
        heatmap_path = generate_heatmap(
            model=model.feature_extractor,
            input_tensor=single_frame,
            original_image=cropped_frames[most_fake_idx],
            target_layer=target_layer,
            device=DEVICE
        )
    except Exception as e:
        print(f"[video_detector] Grad-CAM failed: {e}")

    confidence_score = round(prob * 100, 2)
    facial_score     = round(float(np.mean(frame_scores)) * 100, 2)

    if prob > 0.65:
        verdict = 'fake'
    elif prob < 0.35:
        verdict = 'real'
    else:
        verdict = 'uncertain'

    return {
        'verdict':          verdict,
        'confidence_score': confidence_score,
        'facial_score':     facial_score,
        'temporal_score':   round(temporal_score * 100, 2),
        'heatmap_path':     heatmap_path,
        'artifacts':        _build_video_artifacts(frame_scores, prob)
    }


def _per_frame_scores(model, tensors):
    scores = []
    model.eval()
    with torch.no_grad():
        for t in tensors:
            single = t.unsqueeze(0).unsqueeze(0).to(DEVICE)
            try:
                logit = model(single)
                scores.append(torch.sigmoid(logit).item())
            except Exception:
                scores.append(0.5)
    return scores


def _temporal_consistency(frame_scores):
    if len(frame_scores) < 2:
        return 0.5
    variance    = float(np.var(frame_scores))
    consistency = max(0.0, 1.0 - (variance / 0.25))
    return round(consistency, 4)


def _build_video_artifacts(frame_scores, overall_prob):
    if overall_prob < 0.35:
        return []
    regions   = ['face swap boundary', 'eye blink inconsistency',
                 'lip sync mismatch', 'skin tone shift', 'hair artifact']
    suspicious = sorted([(i, s) for i, s in enumerate(frame_scores) if s > 0.6],
                        key=lambda x: x[1], reverse=True)
    artifacts = []
    for rank, (frame_idx, score) in enumerate(suspicious[:4]):
        severity = 'high' if score > 0.8 else 'medium' if score > 0.65 else 'low'
        artifacts.append({'region': regions[rank % len(regions)], 'severity': severity, 'x': frame_idx, 'y': 0})
    return artifacts