"""Backend application configuration loaded from environment variables."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "FraudShield Real-Time Fraud Detection API"
    app_version: str = "1.0.0"
    app_env: str = "development"
    api_host: str = "0.0.0.0"
    api_port: int = 8000

    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    mongodb_uri: str = ""
    mongodb_db_name: str = "fraudshield"

    # Demonstration default risk classification thresholds (configurable via env)
    risk_threshold_medium: float = 0.35
    risk_threshold_high: float = 0.70
    fraud_decision_threshold: float = 0.50

    model_artifacts_dir: str = "artifacts"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        protected_namespaces=("settings_",),
    )

    @property
    def cors_origin_list(self) -> List[str]:
        origins = [o.strip() for o in self.cors_origins.split(",") if o.strip()]
        return origins or ["http://localhost:3000"]

    @property
    def resolved_artifacts_dir(self) -> Path:
        candidate = Path(self.model_artifacts_dir)
        if candidate.is_absolute():
            return candidate
        # Resolve relative to backend/ directory
        backend_dir = Path(__file__).resolve().parent.parent.parent
        rel_backend = (backend_dir / candidate).resolve()
        if rel_backend.exists():
            return rel_backend
        return Path(self.model_artifacts_dir).resolve()


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
