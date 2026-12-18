"""FastAPI application entrypoint."""

import asyncio
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import admin, analytics, auth, content, coursegen, coursepack, courses, learning, local_preview, materials, payments, quiz, support, workspaces
from app.services.support_notifications import configured, run_notifications


@asynccontextmanager
async def lifespan(_: FastAPI):
    # 生产启动自检：默认密钥/模拟驱动等硬性配置缺失时拒绝启动
    from app.config import validate_prod_settings

    validate_prod_settings()
    # Dev convenience: create tables on first boot. Prod relies on
    # alembic migrations (see server Dockerfile CMD).
    if settings.environment == "dev":
        from app.database import Base, engine

        Base.metadata.create_all(engine)
    worker = asyncio.create_task(run_notifications()) if configured() else None
    try:
        yield
    finally:
        if worker:
            worker.cancel()
            with suppress(asyncio.CancelledError):
                await worker


app = FastAPI(title=settings.app_name, version="0.1.0", lifespan=lifespan)

# web dev server and prod domain both hit the API
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(courses.router)
app.include_router(learning.router)
app.include_router(local_preview.router)
app.include_router(materials.router)
app.include_router(coursepack.router)
app.include_router(payments.router)
app.include_router(admin.router)
app.include_router(analytics.router)
app.include_router(coursegen.router)
app.include_router(content.router)
app.include_router(quiz.router)
app.include_router(support.router)
app.include_router(workspaces.router)
app.include_router(workspaces.admin_router)


@app.get("/healthz")
def healthz() -> dict:
    return {"ok": True, "env": settings.environment}
