from __future__ import annotations

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import init_db
from app.routers import agents, correlations, detections, hooks, humans, n8n, onboarding, policies, scenarios


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    init_db()
    yield


app = FastAPI(
    title="AgentIDP",
    description="Identity Provider for AI Agents",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(agents.router, prefix=settings.API_PREFIX, tags=["agents"])
app.include_router(humans.router, prefix=settings.API_PREFIX, tags=["humans"])
app.include_router(onboarding.router, prefix=settings.API_PREFIX, tags=["onboarding"])
app.include_router(
    correlations.router, prefix=settings.API_PREFIX, tags=["correlations"]
)
app.include_router(hooks.router, prefix=settings.API_PREFIX, tags=["hooks"])
app.include_router(n8n.router, prefix=settings.API_PREFIX, tags=["n8n"])
app.include_router(
    detections.router, prefix=settings.API_PREFIX, tags=["detections"]
)
app.include_router(policies.router, prefix=settings.API_PREFIX, tags=["policies"])
app.include_router(
    scenarios.router, prefix=settings.API_PREFIX, tags=["scenarios"]
)


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}
