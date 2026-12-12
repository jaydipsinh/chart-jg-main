"""Clean FastAPI entry point for the 3-Pillar Stock AI Platform."""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse

from app.api.routes import router
from app.core.config import get_cors_origins
from app.core.universe import get_universe_counts

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(name)s  %(message)s",
)
logging.getLogger("yfinance").setLevel(logging.CRITICAL)
logging.getLogger("urllib3.connectionpool").setLevel(logging.ERROR)


@asynccontextmanager
async def lifespan(app: FastAPI):
    counts = get_universe_counts()
    logging.info("Stock AI 4.0 initialized — Futures: %d, All NSE: %d", counts["futures"], counts["all"])
    yield


app = FastAPI(
    title="Stock AI — 3-Pillar Equity Platform",
    description="Technical + Fundamental + Event/News Stock Screener for F&O & All NSE Shares with Multi-Sort Priority Engine.",
    version="4.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router, prefix="/api")


@app.get("/doc", include_in_schema=False)
@router.get("/api/docs", include_in_schema=False)
async def doc_redirect():
    return RedirectResponse(url="/docs")


@app.get("/", tags=["root"])
async def root():
    return {
        "name": "Stock AI 4.0 (Technical + Fundamental + Event/News)",
        "universes": ["futures", "all"],
        "docs": "/docs",
        "endpoints": [
            "/api/health",
            "/api/market",
            "/api/stocks?universe=futures|all&sort=priority_score:desc",
            "/api/stocks/{symbol}",
            "/api/events?universe=futures|all",
            "/api/watchlist",
        ],
    }
