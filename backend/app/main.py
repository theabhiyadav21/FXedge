from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .database import Base, engine
from .routers import (
    accounts,
    analytics,
    auth,
    calculators,
    imports,
    ml,
    montecarlo,
    public,
    risk,
    strategies,
    trades,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    settings.model_dir.mkdir(parents=True, exist_ok=True)
    yield


app = FastAPI(
    title="FXedge API",
    description="Trading journal, risk calculators, Monte Carlo simulation and ML win probability.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

api = "/api"
for module in (auth, accounts, trades, strategies, calculators, analytics, montecarlo, imports, ml, risk, public):
    app.include_router(module.router, prefix=api)


@app.get("/api/health", tags=["system"])
def health() -> dict:
    return {"status": "ok", "service": settings.app_name, "version": "1.0.0"}
