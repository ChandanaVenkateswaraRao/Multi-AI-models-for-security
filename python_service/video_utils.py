import cv2
import numpy as np
import os
import uuid

UPLOAD_DIR = "tmp_uploads"


def extract_frames(video_path: str, num_frames: int = 5) -> list:
    """
    Uniformly sample num_frames from a video.
    Returns list of saved JPEG frame paths.
    """
    cap   = cv2.VideoCapture(video_path)
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

    if total <= 0:
        cap.release()
        return []

    indices     = np.linspace(0, total - 1, num=min(num_frames, total), dtype=int)
    frame_paths = []

    for idx in indices:
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(idx))
        ret, frame = cap.read()
        if not ret:
            continue
        p = os.path.join(UPLOAD_DIR, f"{uuid.uuid4().hex}.jpg")
        cv2.imwrite(p, frame, [cv2.IMWRITE_JPEG_QUALITY, 85])
        frame_paths.append(p)

    cap.release()
    return frame_paths


def video_duration(video_path: str) -> float:
    """Return video duration in seconds."""
    cap = cv2.VideoCapture(video_path)
    fps   = cap.get(cv2.CAP_PROP_FPS) or 25
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    cap.release()
    return total / fps if total > 0 else 0.0