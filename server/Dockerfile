FROM python:3.11-slim

WORKDIR /app

# Install dependencies first for layer caching
COPY pyproject.toml ./
RUN pip install --no-cache-dir \
    fastapi "uvicorn[standard]" sqlalchemy pydantic pydantic-settings \
    "python-jose[cryptography]" "passlib[bcrypt]" httpx python-multipart \
    alembic psycopg2-binary

COPY app ./app
COPY content ./content
COPY import_coursepack.py ./
COPY alembic.ini ./
COPY migrations ./migrations

EXPOSE 8000

# Run migrations then start (single-container simple mode);
# for k8s/multi-instance, run migrations as a Job instead.
CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000"]
