from __future__ import annotations
from dataclasses import asdict
from pathlib import Path
import time
import cv2, numpy as np
from flask import Flask, jsonify, render_template, request
from cats_identifier.config import Settings
from cats_identifier.core.classifier import ResNet18IdentityClassifier
from cats_identifier.core.detector import UltralyticsCatDetector
from cats_identifier.core.model_runtime import ModelRuntime
from cats_identifier.core.pipeline import IdentityPipeline
from cats_identifier.data.samples import SampleStore
from cats_identifier.artifacts import ArtifactStore

def _decode_upload():
    if "image" not in request.files: raise ValueError("missing image")
    raw=request.files["image"].read(); image=cv2.imdecode(np.frombuffer(raw,np.uint8),cv2.IMREAD_COLOR)
    if image is None: raise ValueError("invalid image")
    return image

def default_loader(weights, metadata, device):
    return ResNet18IdentityClassifier(weights,metadata,device)

def build_services(settings: Settings):
    artifact_store=ArtifactStore(settings.artifacts_dir)
    active_paths=artifact_store.active_paths()
    weights,metadata=active_paths if active_paths else (settings.classifier_weights,settings.classifier_metadata)
    runtime=ModelRuntime(weights,metadata,settings.resolved_device(),default_loader)
    runtime.load()
    detector=UltralyticsCatDetector(settings.yolo_weights,settings.detection_threshold,settings.resolved_device())
    return IdentityPipeline(detector,runtime), SampleStore(settings.data_dir), runtime

def create_app(settings: Settings | None=None, *, pipeline=None, samples=None, runtime=None) -> Flask:
    settings=settings or Settings.from_env()
    app=Flask(__name__,template_folder="templates",static_folder="static")
    if pipeline is None or samples is None or runtime is None:
        pipeline,samples,runtime=build_services(settings)
    app.extensions["cats.pipeline"]=pipeline; app.extensions["cats.samples"]=samples; app.extensions["cats.runtime"]=runtime
    last_auto_capture: dict[str, float] = {}

    @app.get("/")
    def index(): return render_template("index.html")

    @app.get("/api/status")
    def status(): return jsonify(asdict(runtime.status()))

    @app.post("/api/predict")
    def predict():
        try: image=_decode_upload(); result=pipeline.predict(image)
        except ValueError as e: return jsonify({"error":str(e)}),400
        except RuntimeError as e: return jsonify({"error":str(e)}),503
        payload=result.to_dict()
        if settings.auto_capture_enabled:
            now=time.monotonic()
            for p in result.predictions:
                key=p.identity or "unknown"
                due=now-last_auto_capture.get(key, float("-inf")) >= settings.auto_capture_cooldown_seconds
                if p.known and p.identity_confidence >= settings.auto_capture_threshold and due:
                    crop=pipeline.crop(image,p.bbox)
                    samples.save_candidate(crop,p.identity,p.identity_confidence,"model_prediction")
                    last_auto_capture[key]=now
        return jsonify(payload)

    @app.post("/api/samples/manual")
    def add_manual():
        label=(request.form.get("label") or "").lower().strip()
        allowed=set(runtime.status().classes)
        if label not in allowed: return jsonify({"error":"invalid label","allowed":sorted(allowed)}),400
        try: image=_decode_upload(); detections=pipeline.detector.detect(image)
        except ValueError as e: return jsonify({"error":str(e)}),400
        if not detections: return jsonify({"error":"no cat detected"}),422
        # Explicit deterministic rule for the simple standalone UI: highest-confidence cat.
        det=detections[0]; crop=pipeline.crop(image,det.bbox); record=samples.save_approved(crop,label,"human_web")
        return jsonify({"status":"approved","sample_id":record.sample_id,"label":label,"bbox":det.bbox,"detection_confidence":det.confidence,"multiple_cats":len(detections)>1})

    @app.get("/api/candidates")
    def candidates(): return jsonify([asdict(x) for x in samples.list_candidates()])

    @app.post("/api/candidates/<sample_id>/approve")
    def approve(sample_id):
        data=request.get_json(silent=True) or {}; label=str(data.get("label","")).lower()
        allowed=set(runtime.status().classes)
        if label not in allowed: return jsonify({"error":"invalid label","allowed":sorted(allowed)}),400
        try: rec=samples.approve_candidate(sample_id,label)
        except FileNotFoundError: return jsonify({"error":"candidate not found"}),404
        return jsonify(asdict(rec))

    @app.post("/api/candidates/<sample_id>/reject")
    def reject(sample_id):
        try: samples.reject_candidate(sample_id)
        except FileNotFoundError: return jsonify({"error":"candidate not found"}),404
        return jsonify({"status":"rejected"})

    @app.post("/api/model/reload")
    def reload_model():
        active_paths=ArtifactStore(settings.artifacts_dir).active_paths()
        if active_paths:
            return jsonify(asdict(runtime.reload(*active_paths)))
        return jsonify(asdict(runtime.reload()))

    return app
