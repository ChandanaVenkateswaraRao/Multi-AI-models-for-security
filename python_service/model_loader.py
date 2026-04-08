import torch
import timm
import torch.nn as nn
from torchvision import models

_image_model = None
_video_model = None

DEVICE = torch.device('cuda' if torch.cuda.is_available() else 'cpu')


class XceptionDetector(nn.Module):
    def __init__(self):
        super().__init__()
        self.backbone = timm.create_model('legacy_xception', pretrained=True, num_classes=0)
        in_features   = self.backbone.num_features
        self.head = nn.Sequential(
            nn.Dropout(0.5),
            nn.Linear(in_features, 512),
            nn.ReLU(),
            nn.Dropout(0.3),
            nn.Linear(512, 1)
        )

    def forward(self, x):
        feats  = self.backbone(x)
        logits = self.head(feats)
        return logits


class ResNextLSTM(nn.Module):
    def __init__(self, hidden_size=256, num_layers=2, sequence_len=20):
        super().__init__()
        self.sequence_len = sequence_len

        # Use torchvision ResNeXt50 - avoids HuggingFace cache issues
        resnext = models.resnext50_32x4d(weights=models.ResNeXt50_32X4D_Weights.IMAGENET1K_V1)
        # Remove final FC layer - use as feature extractor
        self.feature_extractor = nn.Sequential(*list(resnext.children())[:-1])
        feat_dim = 2048

        self.lstm = nn.LSTM(
            input_size=feat_dim,
            hidden_size=hidden_size,
            num_layers=num_layers,
            batch_first=True,
            dropout=0.3
        )
        self.classifier = nn.Sequential(
            nn.Dropout(0.5),
            nn.Linear(hidden_size, 128),
            nn.ReLU(),
            nn.Linear(128, 1)
        )

    def forward(self, x):
        B, T, C, H, W = x.shape
        x_flat      = x.view(B * T, C, H, W)
        feats       = self.feature_extractor(x_flat)   # (B*T, 2048, 1, 1)
        feats       = feats.view(B, T, -1)             # (B, T, 2048)
        lstm_out, _ = self.lstm(feats)
        out         = self.classifier(lstm_out[:, -1, :])
        return out


def get_image_model():
    global _image_model
    if _image_model is None:
        print("[model_loader] Loading XceptionNet...")
        _image_model = XceptionDetector().to(DEVICE)
        _image_model.eval()
        print(f"[model_loader] XceptionNet ready on {DEVICE}")
    return _image_model


def get_video_model():
    global _video_model
    if _video_model is None:
        print("[model_loader] Loading ResNext+LSTM...")
        _video_model = ResNextLSTM().to(DEVICE)
        _video_model.eval()
        print(f"[model_loader] ResNext+LSTM ready on {DEVICE}")
    return _video_model