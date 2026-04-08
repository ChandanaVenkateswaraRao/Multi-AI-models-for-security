import torch
import numpy as np
from PIL import Image
from facenet_pytorch import MTCNN

_mtcnn = None


def get_mtcnn():
    global _mtcnn
    if _mtcnn is None:
        device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
        _mtcnn = MTCNN(
            image_size=299,
            margin=20,
            keep_all=False,
            post_process=False,
            device=device
        )
    return _mtcnn


def detect_and_crop_face(image: Image.Image, size: int = 299):
    mtcnn       = get_mtcnn()
    face_tensor = mtcnn(image)

    if face_tensor is not None:
        arr = face_tensor.permute(1, 2, 0).numpy().astype(np.uint8)
        return Image.fromarray(arr).resize((size, size))

    # Fallback: centre crop
    w, h   = image.size
    margin = min(w, h) // 10
    left   = (w - min(w, h)) // 2 + margin
    top    = (h - min(w, h)) // 2 + margin
    right  = left + min(w, h) - 2 * margin
    bottom = top  + min(w, h) - 2 * margin
    return image.crop((left, top, right, bottom)).resize((size, size))


def get_face_boxes(image: Image.Image):
    from facenet_pytorch import MTCNN as MTCNN_ALL
    mtcnn_all   = MTCNN_ALL(keep_all=True, post_process=False)
    boxes, _    = mtcnn_all.detect(image)
    if boxes is None:
        return []
    return boxes.tolist()