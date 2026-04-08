import torch
import torch.nn.functional as F
import numpy as np
import cv2

class GradCAM:
    """Calculates Grad-CAM for a given model and target convolutional layer across 4D and 5D inputs."""
    def __init__(self, model, target_layer):
        self.model = model
        self.target_layer = target_layer
        self.gradients = None
        self.activations = None

        self.target_layer.register_forward_hook(self.save_activation)
        self.target_layer.register_full_backward_hook(self.save_gradient)

    def save_activation(self, module, input, output):
        self.activations = output.detach()

    def save_gradient(self, module, grad_input, grad_output):
        self.gradients = grad_output[0].detach()

    def generate_heatmap(self, input_tensor, class_idx=None):
        self.model.eval()
        
        output = self.model(input_tensor)
        
        if class_idx is None:
            class_idx = torch.argmax(output, dim=1).item()
            
        score = output[:, class_idx]
        
        self.model.zero_grad()
        score.backward()
        
        gradients = self.gradients
        activations = self.activations
        
        if gradients is None or activations is None:
            raise ValueError("Hooks failed. Check the target layer assignment.")
            
        # Automatically negotiate Video Models flattening (S, C, U, V)
        if len(input_tensor.shape) == 5:
            # We intelligently extract the exact middle-frame context gradients ensuring peak info extraction
            seq_target = gradients.size(0) // 2
            gradients = gradients[seq_target:seq_target+1]
            activations = activations[seq_target:seq_target+1]
            
        b, k, u, v = gradients.size()
        
        alpha = gradients.mean(dim=(2, 3), keepdim=True)
        weighted_activations = alpha * activations
        heatmap = weighted_activations.sum(dim=1, keepdim=True)
        heatmap = F.relu(heatmap)
        
        heatmap_max = heatmap.max()
        if heatmap_max == 0:
            heatmap_max = 1e-8
        heatmap /= heatmap_max
        
        heatmap = heatmap.squeeze().cpu().numpy()
        return heatmap

def overlay_heatmap(image, heatmap, alpha=0.5, colormap=cv2.COLORMAP_JET):
    if not isinstance(image, np.ndarray):
        image = np.array(image)
        if len(image.shape) == 3 and image.shape[2] == 3:
            image = cv2.cvtColor(image, cv2.COLOR_RGB2BGR)
            
    heatmap = cv2.resize(heatmap, (image.shape[1], image.shape[0]))
    
    heatmap = np.uint8(255 * heatmap)
    heatmap_colored = cv2.applyColorMap(heatmap, colormap)
    
    superimposed_img = heatmap_colored * alpha + image * (1.0 - alpha)
    superimposed_img = np.clip(superimposed_img, 0, 255).astype(np.uint8)
    
    return superimposed_img
