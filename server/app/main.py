"""FastAPI application entrypoint."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import admin, auth, coursegen, courses, learning, payments

app = FastAPI(title=settings.app_name, version="0.1.0")

# web dev server and prod domain both hit the API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "https://ai-infra-academy.com"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(courses.router)
app.include_router(learning.router)
app.include_router(payments.router)
app.include_router(admin.router)
app.include_router(coursegen.router)


@app.get("/healthz")
def healthz() -> dict:
    return {"ok": True, "env": settings.environment}
