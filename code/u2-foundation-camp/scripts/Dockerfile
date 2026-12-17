# Dockerfile —— 多阶段构建：builder 编译/装依赖，runner 只带产物
FROM python:3.12-slim AS builder
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt -t /app/deps

FROM python:3.12-slim AS runner
WORKDIR /app
ENV PYTHONUNBUFFERED=1
COPY --from=builder /app/deps ./deps
COPY app/ ./app/
EXPOSE 8000
CMD ["python", "app/main.py"]
