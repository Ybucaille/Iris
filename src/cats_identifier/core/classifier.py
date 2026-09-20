from __future__ import annotations
from pathlib import Path
import numpy as np
from PIL import Image
from cats_identifier.metadata import ModelMetadata, sha256_file
from cats_identifier.types import IdentityResult

class ResNet18IdentityClassifier:
    def __init__(self, weights: Path, metadata: ModelMetadata, device: str = "cpu"):
        if metadata.architecture != "resnet18_classifier":
            raise ValueError(f"Expected resnet18_classifier, got {metadata.architecture}")
        if not weights.exists():
            raise FileNotFoundError(f"Classifier weights not found: {weights}")
        if metadata.sha256 and sha256_file(weights) != metadata.sha256:
            raise ValueError("Classifier weights SHA-256 does not match metadata")
        import torch
        from torchvision import models, transforms
        self.torch = torch
        self.metadata = metadata
        self.device = torch.device(device)
        model = models.resnet18(weights=None)
        model.fc = torch.nn.Linear(model.fc.in_features, len(metadata.classes))
        state = torch.load(weights, map_location=self.device, weights_only=True)
        model.load_state_dict(state)
        model.to(self.device)
        model.eval()
        self.model = model
        self.transform = transforms.Compose([
            transforms.Resize((metadata.input_size, metadata.input_size)),
            transforms.ToTensor(),
            transforms.Normalize(list(metadata.normalization_mean), list(metadata.normalization_std)),
        ])

    def classify(self, crop_bgr: np.ndarray) -> IdentityResult:
        if crop_bgr.size == 0:
            return IdentityResult(None, 0.0, False, self.metadata.model_version, "empty_crop")
        image = Image.fromarray(crop_bgr[:, :, ::-1])
        tensor = self.transform(image).unsqueeze(0).to(self.device)
        with self.torch.inference_mode():
            logits = self.model(tensor)
            probs = self.torch.softmax(logits, dim=1)
            confidence, pred = self.torch.max(probs, 1)
        confidence_value = float(confidence.item())
        label = self.metadata.index_to_class[int(pred.item())]
        if confidence_value < self.metadata.identity_threshold:
            return IdentityResult(None, confidence_value, False, self.metadata.model_version, "below_identity_threshold")
        return IdentityResult(label, confidence_value, True, self.metadata.model_version)
