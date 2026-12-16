"""Pydantic request and response schemas for FraudShield API."""

from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field

MerchantCategory = Literal[
    "grocery",
    "retail",
    "restaurant",
    "travel",
    "electronics",
    "digital_goods",
    "gaming",
    "financial",
]

RiskLevel = Literal["Low", "Medium", "High"]


class TransactionInput(BaseModel):
    amount: float = Field(..., gt=0, le=1_000_000, description="Transaction amount in USD")
    hour_of_day: int = Field(..., ge=0, le=23, description="Hour of day (0-23)")
    distance_from_home_km: float = Field(..., ge=0, le=25000, description="Distance from cardholder home in km")
    distance_from_last_txn_km: float = Field(..., ge=0, le=25000, description="Distance from previous transaction in km")
    time_since_last_txn_mins: float = Field(..., ge=0.1, le=10080, description="Minutes elapsed since previous transaction")
    txn_count_24h: int = Field(..., ge=1, le=500, description="Total transactions in the past 24 hours")
    amount_to_avg_ratio: float = Field(..., gt=0, le=100, description="Ratio of current amount to cardholder average")
    merchant_risk_score: float = Field(..., ge=0.0, le=1.0, description="Merchant historical risk score (0-1)")
    device_trust_score: float = Field(..., ge=0.0, le=1.0, description="Device fingerprint trust score (0-1)")
    card_present: int = Field(..., ge=0, le=1, description="1 if physical card chip/swipe present, 0 if card-not-present")
    international_txn: int = Field(..., ge=0, le=1, description="1 if cross-border transaction, 0 if domestic")
    merchant_category: MerchantCategory = Field(..., description="Merchant category label")

    cardholder_id: Optional[str] = Field(default="CH-DEMO-1001", max_length=64)
    merchant_name: Optional[str] = Field(default="Online Merchant", max_length=120)
    location: Optional[str] = Field(default="New York, US", max_length=120)

    model_config = {
        "json_schema_extra": {
            "example": {
                "amount": 1840.50,
                "hour_of_day": 2,
                "distance_from_home_km": 420.0,
                "distance_from_last_txn_km": 315.0,
                "time_since_last_txn_mins": 6.5,
                "txn_count_24h": 9,
                "amount_to_avg_ratio": 5.4,
                "merchant_risk_score": 0.78,
                "device_trust_score": 0.18,
                "card_present": 0,
                "international_txn": 1,
                "merchant_category": "electronics",
                "cardholder_id": "CH-4821",
                "merchant_name": "Global Tech Outlet",
                "location": "London, UK",
            }
        }
    }


class BatchPredictRequest(BaseModel):
    transactions: List[TransactionInput] = Field(..., min_length=1, max_length=100)


class FeatureContribution(BaseModel):
    feature: str
    raw_value: Any
    shap_value: float
    abs_shap: float
    impact: Literal["increases_risk", "decreases_risk"]
    human_explanation: str


class ShapExplanationResponse(BaseModel):
    transaction_id: str
    model_name: str
    explainer_type: str
    base_value: float
    predicted_probability: float
    disclaimer: str
    summary_text: str
    top_contributions: List[FeatureContribution]


class RiskThresholds(BaseModel):
    medium: float
    high: float
    decision_boundary: float
    note: str


class PredictionResponse(BaseModel):
    transaction_id: str
    created_at: str
    fraud_probability: float
    confidence_score: float
    is_fraud: bool
    risk_level: RiskLevel
    model_name: str
    thresholds_used: RiskThresholds
    transaction: TransactionInput
    explanation: ShapExplanationResponse


class BatchPredictResponse(BaseModel):
    total: int
    fraud_count: int
    legitimate_count: int
    results: List[PredictionResponse]


class TransactionRecord(BaseModel):
    transaction_id: str
    created_at: str
    amount: float
    merchant_category: str
    merchant_name: str
    cardholder_id: str
    location: str
    fraud_probability: float
    confidence_score: float
    is_fraud: bool
    risk_level: RiskLevel
    model_name: str
    features: Dict[str, Any]
    top_contributions: List[FeatureContribution] = []


class PaginatedTransactionsResponse(BaseModel):
    items: List[TransactionRecord]
    total: int
    page: int
    page_size: int
    total_pages: int


class DashboardStatsResponse(BaseModel):
    total_transactions: int
    fraudulent_transactions: int
    legitimate_transactions: int
    fraud_detection_rate: float
    average_transaction_amount: float
    high_risk_count: int
    storage_mode: Literal["mongodb", "demo_fallback"]
    dataset_label: str
    selected_model: str
    fraud_trend: List[Dict[str, Any]]
    risk_distribution: List[Dict[str, Any]]
    category_distribution: List[Dict[str, Any]]
    recent_suspicious_transactions: List[TransactionRecord]


class ModelMetricsResponse(BaseModel):
    selected_model: str
    selection_criterion: str
    dataset_source: str
    dataset_label: str
    trained_at_utc: str
    cleaning_report: Dict[str, Any]
    eda_summary: Dict[str, Any]
    split_summary: Dict[str, Any]
    models: List[Dict[str, Any]]


class FeatureImportanceResponse(BaseModel):
    model_name: str
    explainer_type: str
    sample_size: int
    base_value: float
    note: str
    global_importance: List[Dict[str, Any]]


class HealthResponse(BaseModel):
    status: Literal["healthy", "degraded"]
    model_loaded: bool
    selected_model: str
    storage_mode: Literal["mongodb", "demo_fallback"]
    risk_thresholds: RiskThresholds
    version: str
