# Teaching HTTP image. Bind a reviewed Python image digest for a real release.
FROM python:3.11-slim
WORKDIR /app
COPY demo_service.py /app/demo_service.py
ENV HOST=0.0.0.0 PORT=8080 READY=true
USER 65532:65532
EXPOSE 8080
CMD ["python", "demo_service.py"]
