# DA1 · Iris SVM

Chạy API từ thư mục gốc với Python 3.12.

    python -m venv .venv
    .\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
    .\.venv\Scripts\python.exe -m uvicorn backend.app:app --port 8000

Trong PowerShell thứ hai tại thư mục gốc, chạy giao diện.

    python -m http.server 5500 --bind 127.0.0.1 --directory frontend

Mở http://127.0.0.1:5500 và chọn **Tiếp tục với tư cách khách**. API tại http://127.0.0.1:8000/docs truy cập công khai. Form tài khoản chỉ mô phỏng như DA4. Lịch sử lưu tối đa 100 lượt trong phiên tab và bị xóa khi thoát. Dữ liệu mẫu lấy từ sklearn.datasets.load_iris. Giao diện dùng CDN cho Chart.js, phông chữ và biểu tượng.

Khi triển khai riêng, đặt FRONTEND_URL cho API và khai báo window.IRIS_API_URL trong frontend/index.html trước API_BASE_URL.
