"""FastAPI REST endpoints for FraudShield."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from app.models.schemas import (
    BatchPredictRequest,
    BatchPredictResponse,
    DashboardStatsResponse,
    FeatureImportanceResponse,
    HealthResponse,
    ModelMetricsResponse,
    PaginatedTransactionsResponse,
    PredictionResponse,
    ShapExplanationResponse,
    TransactionInput,
)
from app.services.ml_service import MLService
from app.services.transaction_service import TransactionService

router = APIRouter(prefix="/api", tags=["FraudShield API"])


def get_ml_service(request: Request) -> MLService:
    return request.app.state.ml_service


def get_txn_service(request: Request) -> TransactionService:
    return request.app.state.txn_service


@router.get("/health", response_model=HealthResponse, summary="System health & model readiness check")
def health_check(
    request: Request,
    ml_service: MLService = Depends(get_ml_service),
) -> HealthResponse:
    db = request.app.state.db
    settings = request.app.state.settings
    return HealthResponse(
        status="healthy" if ml_service.is_loaded else "degraded",
        model_loaded=ml_service.is_loaded,
        selected_model=getattr(ml_service, "selected_model", "unavailable"),
        storage_mode=db.mode,
        risk_thresholds=ml_service.get_thresholds(),
        version=settings.app_version,
    )


@router.get("/dashboard/stats", response_model=DashboardStatsResponse, summary="Aggregate dashboard KPIs and charts")
def dashboard_stats(
    txn_service: TransactionService = Depends(get_txn_service),
) -> DashboardStatsResponse:
    return txn_service.get_dashboard_stats()


@router.get("/transactions", response_model=PaginatedTransactionsResponse, summary="Search and paginate scored transactions")
def list_transactions(
    q: Optional[str] = Query(default=None, max_length=100, description="Search ID, merchant, cardholder, or location"),
    status_filter: Optional[str] = Query(default="all", alias="status", pattern="^(all|fraud|legitimate)$"),
    risk_level: Optional[str] = Query(default="all", pattern="^(all|Low|Medium|High)$"),
    merchant_category: Optional[str] = Query(default="all", max_length=40),
    page: int = Query(default=1, ge=1, le=1000),
    page_size: int = Query(default=10, ge=1, le=100),
    txn_service: TransactionService = Depends(get_txn_service),
) -> PaginatedTransactionsResponse:
    return txn_service.list_transactions(
        q=q,
        status=status_filter,
        risk_level=risk_level,
        merchant_category=merchant_category,
        page=page,
        page_size=page_size,
    )


@router.post("/predict", response_model=PredictionResponse, summary="Score a single transaction in real time with SHAP")
def predict_transaction(
    payload: TransactionInput,
    ml_service: MLService = Depends(get_ml_service),
    txn_service: TransactionService = Depends(get_txn_service),
) -> PredictionResponse:
    if not ml_service.is_loaded:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="ML model artifacts are not loaded.",
        )
    prediction = ml_service.predict_single(payload)
    txn_service.save_prediction(prediction)
    return prediction


@router.post("/predict/batch", response_model=BatchPredictResponse, summary="Score up to 100 transactions in one batch")
def predict_batch(
    payload: BatchPredictRequest,
    ml_service: MLService = Depends(get_ml_service),
    txn_service: TransactionService = Depends(get_txn_service),
) -> BatchPredictResponse:
    if not ml_service.is_loaded:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="ML model artifacts are not loaded.",
        )
    results = []
    for txn in payload.transactions:
        pred = ml_service.predict_single(txn)
        txn_service.save_prediction(pred)
        results.append(pred)

    fraud_count = sum(1 for r in results if r.is_fraud)
    return BatchPredictResponse(
        total=len(results),
        fraud_count=fraud_count,
        legitimate_count=len(results) - fraud_count,
        results=results,
    )


@router.get("/model/metrics", response_model=ModelMetricsResponse, summary="Get trained model comparison, ROC/PR curves & EDA")
def model_metrics(
    ml_service: MLService = Depends(get_ml_service),
) -> ModelMetricsResponse:
    if not ml_service.metadata:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Model evaluation metadata not available.",
        )
    m = ml_service.metadata
    return ModelMetricsResponse(
        selected_model=m["selected_model"],
        selection_criterion=m["selection_criterion"],
        dataset_source=m["dataset_source"],
        dataset_label=m["dataset_label"],
        trained_at_utc=m["trained_at_utc"],
        cleaning_report=m["cleaning_report"],
        eda_summary=m["eda_summary"],
        split_summary=m["split_summary"],
        models=m["models"],
    )


@router.get("/model/feature-importance", response_model=FeatureImportanceResponse, summary="Get global SHAP feature importance")
def model_feature_importance(
    ml_service: MLService = Depends(get_ml_service),
) -> FeatureImportanceResponse:
    if not ml_service.shap_summary:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="SHAP summary metadata not available.",
        )
    s = ml_service.shap_summary
    return FeatureImportanceResponse(
        model_name=s["model_name"],
        explainer_type=s["explainer_type"],
        sample_size=s["sample_size"],
        base_value=s["base_value"],
        note=s["note"],
        global_importance=s["global_importance"],
    )


@router.post("/explain/{transaction_id}", response_model=ShapExplanationResponse, summary="Compute SHAP explanation for a stored transaction")
def explain_transaction(
    transaction_id: str,
    txn_service: TransactionService = Depends(get_txn_service),
) -> ShapExplanationResponse:
    explanation = txn_service.explain_existing_transaction(transaction_id)
    if explanation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Transaction '{transaction_id}' not found.",
        )
    return explanation
