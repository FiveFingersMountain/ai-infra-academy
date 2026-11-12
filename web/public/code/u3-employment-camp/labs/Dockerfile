FROM python:3.12-slim
WORKDIR /app
RUN useradd --create-home learner
COPY qa_service.py ./
USER learner
EXPOSE 8000
HEALTHCHECK --interval=10s --timeout=3s CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/healthz',timeout=2)"
CMD ["python", "qa_service.py", "--port", "8000"]
