"""Environment-based configuration for AI_with_me."""

from __future__ import annotations

import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]


def get_admin_token() -> str:
    return os.getenv("ADMIN_TOKEN", "").strip()


def get_db_path() -> Path:
    raw = os.getenv("DB_PATH", "").strip()
    if raw:
        return Path(raw)
    return BASE_DIR / "data" / "ai_with_me.db"


def get_frontend_dir() -> Path:
    raw = os.getenv("FRONTEND_DIR", "").strip()
    if raw:
        return Path(raw)
    return BASE_DIR / "frontend"


def should_seed_on_empty() -> bool:
    return os.getenv("SEED_ON_EMPTY", "true").strip().lower() in {"1", "true", "yes", "on"}


def get_app_title() -> str:
    return os.getenv("APP_TITLE", "AI_with_me").strip() or "AI_with_me"
