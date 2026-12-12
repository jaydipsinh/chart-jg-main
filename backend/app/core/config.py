"""Application configuration loaded from environment variables."""
import os
from typing import List


def get_cors_origins() -> List[str]:
    raw = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://localhost:3000,https://chart-jg-main.vercel.app",
    )
    return [o.strip() for o in raw.split(",") if o.strip()]


ANGEL_API_KEY = os.getenv("ANGEL_API_KEY", "").strip()
ANGEL_CLIENT_ID = os.getenv("ANGEL_CLIENT_ID", "").strip()
ANGEL_PASSWORD = os.getenv("ANGEL_PASSWORD", "").strip()
ANGEL_TOTP_SECRET = os.getenv("ANGEL_TOTP_SECRET", "").strip()

CACHE_TTL_LIVE_SEC = int(os.getenv("CACHE_TTL_LIVE_SEC", "60"))
CACHE_TTL_EOD_SEC = int(os.getenv("CACHE_TTL_EOD_SEC", "1800"))
FUNDAMENTAL_TTL_SEC = int(os.getenv("FUNDAMENTAL_TTL_SEC", "86400"))
NEWS_TTL_SEC = int(os.getenv("NEWS_TTL_SEC", "900"))

DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data")
