import json
import os
from typing import Optional
from fastapi import FastAPI, HTTPException
from pathlib import Path
BASE = Path(__file__).resolve().parent
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import joblib


app = FastAPI(
    title="IRIS SVM Multi-Kernel & Evaluation API",
    description="API Phân loại hoa Iris kết hợp Endpoint đánh giá mô hình ",
    version="2.1.0"
)




# CẤU HÌNH CORS CHO FRONTEND VÀ BACKEND RIÊNG BIỆT

frontend_url = os.getenv("FRONTEND_URL", "").strip().rstrip("/")

allowed_origins = [
    "http://localhost:5500",
    "http://127.0.0.1:5500",
    "https://nd-svm-frontend.onrender.com",
]

if frontend_url:
    allowed_origins.append(frontend_url)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


#  1. TẢI CÁC MÔ HÌNH VÀ CÁC CHỈ SỐ ĐÁNH GIÁ VÀO BỘ NHỚ
model_files = {
    "linear": "model_linear.pkl",
    "rbf": "model_rbf.pkl",
    "poly": "model_poly.pkl",
    "sigmoid": "model_sigmoid.pkl"
}

models = {}

for kernel_name, file_path in model_files.items():
    file_path = BASE / file_path
    if file_path.exists():
        models[kernel_name] = joblib.load(file_path)
        print(f"OK Đã tải mô hình [{kernel_name}] từ {file_path}")
# Đọc file chỉ số đánh giá metrics.json
metrics_data = {}
if os.path.exists(BASE / "metrics.json"):
    with open(BASE / "metrics.json", "r", encoding="utf-8") as f:
        metrics_data = json.load(f)
        print("OK Đã tải dữ liệu đánh giá mô hình 'metrics.json'")

#  2. CẤU HÌNH DỮ LIỆU ĐẦU VÀO
class IrisInput(BaseModel):
    sepal_length: float
    sepal_width: float
    petal_length: float
    petal_width: float
    model_type: Optional[str] = "linear"

species = {
    0: "setosa",
    1: "versicolor",
    2: "virginica",
}

#  3. CÁC ENDPOINT API

@app.get("/")
def home():
    return {
        "message": "IRIS SVM API is running",
        "version": "2.1.0",
        "status": "online",
        "available_endpoints": [
            "/health",
            "/predict",
            "/metrics",
            "/docs"
        ]
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "loaded_models_count": len(models)
    }

# ENDPOINT Trả về toàn bộ dữ liệu đánh giá mô hình
@app.get("/metrics")
def get_metrics(kernel: Optional[str] = None):
    """
    Trả về chỉ số đánh giá (Accuracy, Precision, Recall, F1, Confusion Matrix)
    Nếu không truyền query parameter 'kernel', trả về dữ liệu của tất cả các mô hình.
    """
    if not metrics_data:
        raise HTTPException(
            status_code=404, 
            detail="Chưa có dữ liệu đánh giá 'metrics.json'. Vui lòng chạy train.py trước!"
        )
    
    if kernel:
        k_lower = kernel.lower()
        if k_lower in metrics_data:
            return {k_lower: metrics_data[k_lower]}
        raise HTTPException(status_code=400, detail=f"Không tìm thấy kernel '{kernel}'.")

    return metrics_data

# ENDPOINT DỰ ĐOÁN
@app.post("/predict")
def predict(data: IrisInput):
    selected_kernel = (data.model_type or "linear").lower()

    model = models.get(selected_kernel)
    if not model:
        model = next(iter(models.values())) if models else None
        selected_kernel = "default"

    if not model:
        raise HTTPException(status_code=500, detail="Chưa có mô hình nào được tải lên máy chủ!")

    features = [[
        data.sepal_length,
        data.sepal_width,
        data.petal_length,
        data.petal_width,
    ]]

    try:
        prediction = int(model.predict(features)[0])
        
        confidence = None
        if hasattr(model, "predict_proba"):
            probabilities = model.predict_proba(features)[0]
            confidence = round(float(max(probabilities)) * 100, 2)

        return {
            "class_id": prediction,
            "prediction": species.get(prediction, "unknown"),
            "kernel_used": selected_kernel,
            "confidence_percent": confidence
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Lỗi khi dự đoán: {str(e)}")
