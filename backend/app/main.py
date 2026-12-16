"""FastAPI application entry point for FraudShield."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import router as api_router
from app.core.config import get_settings
from app.core.database import DatabaseManager
from app.services.ml_service import MLService
from app.services.transaction_service import TransactionService

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("fraudshield.main")


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    db = DatabaseManager(settings.mongodb_uri, settings.mongodb_db_name)
    db.connect()

    ml_service = MLService(settings)
    try:
        ml_service.load_artifacts()
        logger.info("Loaded ML model '%s' and SHAP explainer.", ml_service.selected_model)
    except Exception as exc:
        logger.error("Failed to load ML artifacts: %s", exc)

    txn_service = TransactionService(db=db, ml_service=ml_service)
    if ml_service.is_loaded:
        txn_service.seed_demo_transactions_if_empty()

    app.state.settings = settings
    app.state.db = db
    app.state.ml_service = ml_service
    app.state.txn_service = txn_service

    yield

    db.close()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "Real-time financial transaction fraud detection REST API powered by "
            "Scikit-learn, SMOTE, XGBoost, and SHAP Explainable AI. Developed by Prashant Kumar."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled error during request: %s", exc)
        return JSONResponse(
            status_code=500,
            content={"detail": "Internal server error occurred while processing the request."},
        )

    app.include_router(api_router)

    @app.get("/", tags=["Root"])
    def root() -> dict:
        return {
            "service": "FraudShield API",
            "version": settings.app_version,
            "docs": "/docs",
            "health": "/api/health",
        }

    return app


app = create_app()
