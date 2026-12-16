"""Model inference and SHAP explainability service for real-time fraud scoring."""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd
import shap

from app.core.config import Settings
from app.models.schemas import (
    FeatureContribution,
    PredictionResponse,
    RiskThresholds,
    ShapExplanationResponse,
    TransactionInput,
)

FEATURE_DISPLAY_LABELS = {
    "amount": "Transaction Amount",
    "hour_of_day": "Hour of Day",
    "distance_from_home_km": "Distance From Home",
    "distance_from_last_txn_km": "Distance From Last Transaction",
    "time_since_last_txn_mins": "Time Since Last Transaction",
    "txn_count_24h": "24h Transaction Count",
    "amount_to_avg_ratio": "Amount-to-Average Ratio",
    "merchant_risk_score": "Merchant Risk Score",
    "device_trust_score": "Device Trust Score",
    "card_present": "Physical Card Present",
    "international_txn": "International Transaction",
    "amount_log": "Log Transaction Amount",
    "is_night_txn": "Late-Night Window (00:00–05:00)",
    "velocity_km_per_min": "Travel Velocity (km/min)",
    "high_amount_ratio_flag": "High Amount Spike (>=3x avg)",
    "untrusted_cnp_flag": "Untrusted Card-Not-Present Flag",
}


class MLService:
    """Loads trained model artifacts and provides cached prediction & SHAP explanation."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.model: Any = None
        self.preprocessor: Any = None
        self.metadata: Dict[str, Any] = {}
        self.shap_summary: Dict[str, Any] = {}
        self.explainer: Any = None
        self.explainer_type: str = "TreeExplainer"
        self.base_value: float = 0.0
        self.feature_names: List[str] = []
        self.is_loaded: bool = False

    def load_artifacts(self) -> None:
        artifacts_dir: Path = self.settings.resolved_artifacts_dir
        model_path = artifacts_dir / "model.joblib"
        preprocessor_path = artifacts_dir / "preprocessor.joblib"
        metadata_path = artifacts_dir / "metadata.json"
        shap_path = artifacts_dir / "shap_summary.json"

        if not model_path.exists() or not preprocessor_path.exists():
            raise FileNotFoundError(
                f"Model artifacts not found in {artifacts_dir}. Run 'python -m ml.train' first."
            )

        self.model = joblib.load(model_path)
        self.preprocessor = joblib.load(preprocessor_path)

        if metadata_path.exists():
            with open(metadata_path, "r", encoding="utf-8") as f:
                self.metadata = json.load(f)
        if shap_path.exists():
            with open(shap_path, "r", encoding="utf-8") as f:
                self.shap_summary = json.load(f)

        self.feature_names = list(self.metadata.get("feature_names", []))
        self.selected_model = str(self.metadata.get("selected_model", type(self.model).__name__))

        # Initialize SHAP explainer once for fast real-time explanations
        if "Logistic" in self.selected_model or not hasattr(self.model, "predict_proba"):
            # Fallback zero-centered LinearExplainer if linear model was selected
            n_features = len(self.feature_names) or 24
            self.explainer = shap.LinearExplainer(self.model, np.zeros((1, n_features)))
            self.explainer_type = "LinearExplainer"
            self.base_value = float(np.atleast_1d(self.explainer.expected_value)[0])
        else:
            self.explainer = shap.TreeExplainer(self.model)
            self.explainer_type = "TreeExplainer"
            expected = self.explainer.expected_value
            if isinstance(expected, (list, np.ndarray)):
                self.base_value = float(np.atleast_1d(expected)[-1])
            else:
                self.base_value = float(expected)

        self.is_loaded = True

    def _build_feature_dataframe(self, txn: TransactionInput) -> pd.DataFrame:
        """Convert validated input into the exact feature dataframe expected by preprocessor."""
        row = {
            "amount": float(txn.amount),
            "hour_of_day": int(txn.hour_of_day),
            "distance_from_home_km": float(txn.distance_from_home_km),
            "distance_from_last_txn_km": float(txn.distance_from_last_txn_km),
            "time_since_last_txn_mins": float(txn.time_since_last_txn_mins),
            "txn_count_24h": int(txn.txn_count_24h),
            "amount_to_avg_ratio": float(txn.amount_to_avg_ratio),
            "merchant_risk_score": float(txn.merchant_risk_score),
            "device_trust_score": float(txn.device_trust_score),
            "card_present": int(txn.card_present),
            "international_txn": int(txn.international_txn),
            "merchant_category": str(txn.merchant_category),
            # Deterministic row-level engineered features (identical to ml/preprocess.py)
            "amount_log": float(np.log1p(max(txn.amount, 0.0))),
            "is_night_txn": int(0 <= txn.hour_of_day <= 5),
            "velocity_km_per_min": round(
                float(txn.distance_from_last_txn_km) / max(float(txn.time_since_last_txn_mins), 0.5),
                4,
            ),
            "high_amount_ratio_flag": int(txn.amount_to_avg_ratio >= 3.0),
            "untrusted_cnp_flag": int(txn.card_present == 0 and txn.device_trust_score < 0.45),
        }
        return pd.DataFrame([row])

    def get_thresholds(self) -> RiskThresholds:
        return RiskThresholds(
            medium=self.settings.risk_threshold_medium,
            high=self.settings.risk_threshold_high,
            decision_boundary=self.settings.fraud_decision_threshold,
            note="Demonstration default risk thresholds; configurable via environment variables.",
        )

    def classify_risk(self, probability: float) -> Tuple[str, bool]:
        if probability >= self.settings.risk_threshold_high:
            risk_level = "High"
        elif probability >= self.settings.risk_threshold_medium:
            risk_level = "Medium"
        else:
            risk_level = "Low"
        is_fraud = probability >= self.settings.fraud_decision_threshold
        return risk_level, is_fraud

    def explain_transformed_row(
        self,
        transaction_id: str,
        raw_df: pd.DataFrame,
        transformed_row: np.ndarray,
        probability: float,
        top_k: int = 8,
    ) -> ShapExplanationResponse:
        """Compute per-transaction SHAP contributions and plain-English descriptions."""
        shap_vals = self.explainer.shap_values(transformed_row)
        if isinstance(shap_vals, list):
            shap_vec = np.asarray(shap_vals[1][0], dtype=float)
        elif isinstance(shap_vals, np.ndarray) and shap_vals.ndim == 3:
            shap_vec = np.asarray(shap_vals[0, :, 1], dtype=float)
        else:
            shap_vec = np.asarray(shap_vals[0], dtype=float)

        raw_row = raw_df.iloc[0].to_dict()
        # Consolidate one-hot merchant_category_* columns into a single merchant_category contribution
        aggregated: Dict[str, Dict[str, Any]] = {}
        for idx, fname in enumerate(self.feature_names):
            val = float(shap_vec[idx])
            if fname.startswith("merchant_category_"):
                key = "merchant_category"
                if key not in aggregated:
                    aggregated[key] = {
                        "feature": "merchant_category",
                        "raw_value": raw_row.get("merchant_category", "unknown"),
                        "shap_value": 0.0,
                    }
                aggregated[key]["shap_value"] += val
            else:
                aggregated[fname] = {
                    "feature": fname,
                    "raw_value": _clean_value(raw_row.get(fname, round(float(transformed_row[0, idx]), 3))),
                    "shap_value": val,
                }

        sorted_items = sorted(aggregated.values(), key=lambda x: abs(x["shap_value"]), reverse=True)
        contributions: List[FeatureContribution] = []
        for item in sorted_items[:top_k]:
            s_val = float(item["shap_value"])
            impact = "increases_risk" if s_val >= 0 else "decreases_risk"
            contributions.append(
                FeatureContribution(
                    feature=item["feature"],
                    raw_value=item["raw_value"],
                    shap_value=round(s_val, 4),
                    abs_shap=round(abs(s_val), 4),
                    impact=impact,
                    human_explanation=_format_human_explanation(
                        item["feature"], item["raw_value"], s_val
                    ),
                )
            )

        top_pos = [c for c in contributions if c.impact == "increases_risk"][:2]
        top_neg = [c for c in contributions if c.impact == "decreases_risk"][:2]

        summary_parts = []
        if top_pos:
            drivers = ", ".join(
                f"{FEATURE_DISPLAY_LABELS.get(c.feature, c.feature)} ({c.raw_value})"
                for c in top_pos
            )
            summary_parts.append(f"Primary upward risk drivers in the model: {drivers}.")
        if top_neg:
            mitigators = ", ".join(
                f"{FEATURE_DISPLAY_LABELS.get(c.feature, c.feature)} ({c.raw_value})"
                for c in top_neg
            )
            summary_parts.append(f"Risk-reducing signals: {mitigators}.")

        return ShapExplanationResponse(
            transaction_id=transaction_id,
            model_name=self.selected_model,
            explainer_type=self.explainer_type,
            base_value=round(self.base_value, 4),
            predicted_probability=round(probability, 4),
            disclaimer=(
                "SHAP values reflect how input features influenced the machine learning model's prediction; "
                "they are model-based explanations and not standalone proof of fraud."
            ),
            summary_text=" ".join(summary_parts) or "Model prediction balanced across baseline features.",
            top_contributions=contributions,
        )

    def predict_single(
        self,
        txn: TransactionInput,
        transaction_id: Optional[str] = None,
        created_at: Optional[str] = None,
    ) -> PredictionResponse:
        if not self.is_loaded:
            raise RuntimeError("ML artifacts are not loaded.")

        txn_id = transaction_id or f"TXN-{uuid.uuid4().hex[:10].upper()}"
        timestamp = created_at or datetime.now(timezone.utc).isoformat()

        raw_df = self._build_feature_dataframe(txn)
        X_transformed = self.preprocessor.transform(raw_df)

        prob = float(self.model.predict_proba(X_transformed)[0, 1])
        prob = round(min(max(prob, 0.0), 1.0), 4)
        risk_level, is_fraud = self.classify_risk(prob)
        confidence = round(prob if is_fraud else (1.0 - prob), 4)

        explanation = self.explain_transformed_row(
            transaction_id=txn_id,
            raw_df=raw_df,
            transformed_row=X_transformed,
            probability=prob,
            top_k=8,
        )

        return PredictionResponse(
            transaction_id=txn_id,
            created_at=timestamp,
            fraud_probability=prob,
            confidence_score=confidence,
            is_fraud=is_fraud,
            risk_level=risk_level,  # type: ignore[arg-type]
            model_name=self.selected_model,
            thresholds_used=self.get_thresholds(),
            transaction=txn,
            explanation=explanation,
        )


def _clean_value(val: Any) -> Any:
    if isinstance(val, (np.floating, float)):
        return round(float(val), 3)
    if isinstance(val, (np.integer, int)):
        return int(val)
    return val


def _format_human_explanation(feature: str, raw_value: Any, shap_val: float) -> str:
    label = FEATURE_DISPLAY_LABELS.get(feature, feature.replace("_", " ").title())
    direction = "increased" if shap_val >= 0 else "reduced"
    if feature == "card_present":
        desc = "Physical card present" if int(raw_value) == 1 else "Card-not-present (online/remote)"
        return f"{desc} {direction} the model's fraud score (SHAP {shap_val:+.3f})."
    if feature == "international_txn":
        desc = "Cross-border transaction" if int(raw_value) == 1 else "Domestic transaction"
        return f"{desc} {direction} the model's fraud score (SHAP {shap_val:+.3f})."
    if feature == "is_night_txn":
        desc = "Late-night window (00:00–05:00)" if int(raw_value) == 1 else "Daytime/evening window"
        return f"{desc} {direction} the model's fraud score (SHAP {shap_val:+.3f})."
    return f"{label} = {raw_value} {direction} the model's fraud score (SHAP {shap_val:+.3f})."
