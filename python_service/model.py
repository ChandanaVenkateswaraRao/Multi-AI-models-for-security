import torch
import torch.nn as nn
from torchvision.models import resnet50, ResNet50_Weights
import ssl

# Fix common SSL Certificate download errors on Windows
ssl._create_default_https_context = ssl._create_unverified_context

class DeepfakeImageModel(nn.Module):
    def __init__(self, pretrained=True):
        super(DeepfakeImageModel, self).__init__()
        # Use ImageNet weights if pretrained is True
        weights = ResNet50_Weights.IMAGENET1K_V1 if pretrained else None
        self.resnet = resnet50(weights=weights)
        
        # Remove the final classification layer
        # The output of resnet layer4 is 2048 channels
        num_ftrs = self.resnet.fc.in_features # 2048
        
        # Replace the final layer with a custom fully connected layer
        # Output is 2 (real / fake)
        self.resnet.fc = nn.Linear(num_ftrs, 2)
        
    def forward(self, x):
        return self.resnet(x)

class DeepfakeVideoModel(nn.Module):
    """Optional Phase 2: Video Model using ResNet50 as feature extractor + LSTM"""
    def __init__(self, hidden_size=256, pretrained=True):
        super(DeepfakeVideoModel, self).__init__()
        weights = ResNet50_Weights.IMAGENET1K_V1 if pretrained else None
        resnet = resnet50(weights=weights)
        
        # Feature extractor without the fully connected layer
        self.feature_extractor = nn.Sequential(*list(resnet.children())[:-1])
        
        # LSTM layer (Input: 2048, Hidden: 256)
        self.lstm = nn.LSTM(input_size=2048, hidden_size=hidden_size, batch_first=True)
        
        # Final fully connected layer for classification
        self.fc = nn.Linear(hidden_size, 2)
        
    def forward(self, x):
        # x shape: (batch_size, sequence_length, channels, height, width)
        batch_size, seq_len, c, h, w = x.size()
        
        # Reshape to (batch_size * sequence_length, channels, height, width)
        x = x.view(batch_size * seq_len, c, h, w)
        
        # Extract features
        features = self.feature_extractor(x) # (batch_size * seq_len, 2048, 1, 1)
        features = features.view(batch_size, seq_len, -1) # (batch_size, seq_len, 2048)
        
        # Pass sequence to LSTM
        lstm_out, _ = self.lstm(features) # lstm_out: (batch_size, seq_len, hidden_size)
        
        # Take the output of the last time step
        last_out = lstm_out[:, -1, :] 
        
        # Classification
        out = self.fc(last_out)
        return out
