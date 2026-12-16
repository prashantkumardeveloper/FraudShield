"""Transaction persistence, querying, analytics aggregation, and seeded demo records."""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from app.core.database import DatabaseManager
from app.models.schemas import (
    DashboardStatsResponse,
    PaginatedTransactionsResponse,
    PredictionResponse,
    ShapExplanationResponse,
    TransactionInput,
    TransactionRecord,
)
from app.services.ml_service import MLService


DEMO_SEED_SCENARIOS: List[Dict[str, Any]] = [
    # High-risk / fraud-like realistic scenarios
    {"amount": 2480.00, "hour_of_day": 2, "distance_from_home_km": 680.0, "distance_from_last_txn_km": 540.0, "time_since_last_txn_mins": 4.0, "txn_count_24h": 11, "amount_to_avg_ratio": 7.2, "merchant_risk_score": 0.84, "device_trust_score": 0.14, "card_present": 0, "international_txn": 1, "merchant_category": "electronics", "cardholder_id": "CH-8912", "merchant_name": "EuroTech Direct", "location": "Berlin, DE"},
    {"amount": 1620.50, "hour_of_day": 1, "distance_from_home_km": 920.0, "distance_from_last_txn_km": 410.0, "time_since_last_txn_mins": 7.5, "txn_count_24h": 8, "amount_to_avg_ratio": 5.8, "merchant_risk_score": 0.79, "device_trust_score": 0.21, "card_present": 0, "international_txn": 1, "merchant_category": "digital_goods", "cardholder_id": "CH-3304", "merchant_name": "CloudKeys Digital", "location": "Singapore, SG"},
    {"amount": 3150.00, "hour_of_day": 3, "distance_from_home_km": 1100.0, "distance_from_last_txn_km": 890.0, "time_since_last_txn_mins": 3.2, "txn_count_24h": 12, "amount_to_avg_ratio": 8.4, "merchant_risk_score": 0.88, "device_trust_score": 0.11, "card_present": 0, "international_txn": 1, "merchant_category": "travel", "cardholder_id": "CH-7719", "merchant_name": "Apex Air Charter", "location": "Dubai, AE"},
    {"amount": 890.00, "hour_of_day": 4, "distance_from_home_km": 340.0, "distance_from_last_txn_km": 220.0, "time_since_last_txn_mins": 8.0, "txn_count_24h": 9, "amount_to_avg_ratio": 4.9, "merchant_risk_score": 0.76, "device_trust_score": 0.19, "card_present": 0, "international_txn": 1, "merchant_category": "gaming", "cardholder_id": "CH-5120", "merchant_name": "PixelVault Store", "location": "Warsaw, PL"},
    {"amount": 1340.00, "hour_of_day": 0, "distance_from_home_km": 510.0, "distance_from_last_txn_km": 390.0, "time_since_last_txn_mins": 5.5, "txn_count_24h": 10, "amount_to_avg_ratio": 5.5, "merchant_risk_score": 0.81, "device_trust_score": 0.16, "card_present": 0, "international_txn": 1, "merchant_category": "financial", "cardholder_id": "CH-2094", "merchant_name": "QuickWire Exchange", "location": "Zurich, CH"},
    {"amount": 740.00, "hour_of_day": 23, "distance_from_home_km": 195.0, "distance_from_last_txn_km": 160.0, "time_since_last_txn_mins": 11.0, "txn_count_24h": 7, "amount_to_avg_ratio": 3.8, "merchant_risk_score": 0.69, "device_trust_score": 0.28, "card_present": 0, "international_txn": 1, "merchant_category": "electronics", "cardholder_id": "CH-6642", "merchant_name": "NovaGadgets Hub", "location": "Toronto, CA"},
    # Medium-risk edge scenarios
    {"amount": 420.00, "hour_of_day": 22, "distance_from_home_km": 85.0, "distance_from_last_txn_km": 42.0, "time_since_last_txn_mins": 28.0, "txn_count_24h": 5, "amount_to_avg_ratio": 2.9, "merchant_risk_score": 0.52, "device_trust_score": 0.48, "card_present": 0, "international_txn": 0, "merchant_category": "retail", "cardholder_id": "CH-1180", "merchant_name": "UrbanStyle Co", "location": "Chicago, US"},
    {"amount": 580.00, "hour_of_day": 15, "distance_from_home_km": 145.0, "distance_from_last_txn_km": 95.0, "time_since_last_txn_mins": 22.0, "txn_count_24h": 6, "amount_to_avg_ratio": 3.1, "merchant_risk_score": 0.58, "device_trust_score": 0.44, "card_present": 0, "international_txn": 1, "merchant_category": "travel", "cardholder_id": "CH-4491", "merchant_name": "Skyline Bookings", "location": "Austin, US"},
    # Legitimate realistic scenarios
    {"amount": 64.50, "hour_of_day": 18, "distance_from_home_km": 4.2, "distance_from_last_txn_km": 2.1, "time_since_last_txn_mins": 320.0, "txn_count_24h": 2, "amount_to_avg_ratio": 0.95, "merchant_risk_score": 0.14, "device_trust_score": 0.94, "card_present": 1, "international_txn": 0, "merchant_category": "grocery", "cardholder_id": "CH-1024", "merchant_name": "FreshMart Market", "location": "Seattle, US"},
    {"amount": 38.20, "hour_of_day": 13, "distance_from_home_km": 7.5, "distance_from_last_txn_km": 3.8, "time_since_last_txn_mins": 185.0, "txn_count_24h": 3, "amount_to_avg_ratio": 0.85, "merchant_risk_score": 0.18, "device_trust_score": 0.91, "card_present": 1, "international_txn": 0, "merchant_category": "restaurant", "cardholder_id": "CH-1045", "merchant_name": "Bistro Verde", "location": "Boston, US"},
    {"amount": 124.99, "hour_of_day": 16, "distance_from_home_km": 12.0, "distance_from_last_txn_km": 8.4, "time_since_last_txn_mins": 410.0, "txn_count_24h": 2, "amount_to_avg_ratio": 1.15, "merchant_risk_score": 0.22, "device_trust_score": 0.88, "card_present": 1, "international_txn": 0, "merchant_category": "retail", "cardholder_id": "CH-2102", "merchant_name": "Nordic Apparel", "location": "Denver, US"},
    {"amount": 219.00, "hour_of_day": 11, "distance_from_home_km": 18.0, "distance_from_last_txn_km": 14.0, "time_since_last_txn_mins": 540.0, "txn_count_24h": 1, "amount_to_avg_ratio": 1.35, "merchant_risk_score": 0.24, "device_trust_score": 0.93, "card_present": 0, "international_txn": 0, "merchant_category": "electronics", "cardholder_id": "CH-3190", "merchant_name": "BestTech Store", "location": "San Jose, US"},
    {"amount": 19.99, "hour_of_day": 20, "distance_from_home_km": 1.5, "distance_from_last_txn_km": 0.9, "time_since_last_txn_mins": 260.0, "txn_count_24h": 2, "amount_to_avg_ratio": 0.65, "merchant_risk_score": 0.20, "device_trust_score": 0.95, "card_present": 0, "international_txn": 0, "merchant_category": "digital_goods", "cardholder_id": "CH-3890", "merchant_name": "StreamPlus Media", "location": "New York, US"},
    {"amount": 92.40, "hour_of_day": 17, "distance_from_home_km": 6.4, "distance_from_last_txn_km": 4.0, "time_since_last_txn_mins": 290.0, "txn_count_24h": 2, "amount_to_avg_ratio": 1.05, "merchant_risk_score": 0.12, "device_trust_score": 0.90, "card_present": 1, "international_txn": 0, "merchant_category": "grocery", "cardholder_id": "CH-4210", "merchant_name": "WholeHarvest", "location": "Portland, US"},
    {"amount": 145.00, "hour_of_day": 14, "distance_from_home_km": 22.0, "distance_from_last_txn_km": 11.0, "time_since_last_txn_mins": 480.0, "txn_count_24h": 1, "amount_to_avg_ratio": 1.2, "merchant_risk_score": 0.19, "device_trust_score": 0.89, "card_present": 1, "international_txn": 0, "merchant_category": "restaurant", "cardholder_id": "CH-5501", "merchant_name": "Harbor Grill", "location": "Miami, US"},
    {"amount": 49.00, "hour_of_day": 19, "distance_from_home_km": 9.0, "distance_from_last_txn_km": 5.2, "time_since_last_txn_mins": 195.0, "txn_count_24h": 3, "amount_to_avg_ratio": 0.90, "merchant_risk_score": 0.28, "device_trust_score": 0.86, "card_present": 0, "international_txn": 0, "merchant_category": "gaming", "cardholder_id": "CH-6104", "merchant_name": "ArcadeHub", "location": "Dallas, US"},
    {"amount": 310.00, "hour_of_day": 10, "distance_from_home_km": 15.0, "distance_from_last_txn_km": 9.5, "time_since_last_txn_mins": 600.0, "txn_count_24h": 1, "amount_to_avg_ratio": 1.45, "merchant_risk_score": 0.16, "device_trust_score": 0.96, "card_present": 1, "international_txn": 0, "merchant_category": "financial", "cardholder_id": "CH-7022", "merchant_name": "Metro Credit Union", "location": "Atlanta, US"},
    {"amount": 78.80, "hour_of_day": 12, "distance_from_home_km": 5.1, "distance_from_last_txn_km": 2.4, "time_since_last_txn_mins": 340.0, "txn_count_24h": 2, "amount_to_avg_ratio": 1.0, "merchant_risk_score": 0.15, "device_trust_score": 0.92, "card_present": 1, "international_txn": 0, "merchant_category": "retail", "cardholder_id": "CH-8319", "merchant_name": "City Books & Home", "location": "Phoenix, US"},
    {"amount": 265.00, "hour_of_day": 9, "distance_from_home_km": 32.0, "distance_from_last_txn_km": 18.0, "time_since_last_txn_mins": 720.0, "txn_count_24h": 1, "amount_to_avg_ratio": 1.30, "merchant_risk_score": 0.25, "device_trust_score": 0.87, "card_present": 1, "international_txn": 0, "merchant_category": "travel", "cardholder_id": "CH-9115", "merchant_name": "RailConnect", "location": "Philadelphia, US"},
    {"amount": 54.30, "hour_of_day": 17, "distance_from_home_km": 3.8, "distance_from_last_txn_km": 1.9, "time_since_last_txn_mins": 210.0, "txn_count_24h": 2, "amount_to_avg_ratio": 0.88, "merchant_risk_score": 0.11, "device_trust_score": 0.97, "card_present": 1, "international_txn": 0, "merchant_category": "grocery", "cardholder_id": "CH-9420", "merchant_name": "GreenLeaf Market", "location": "San Diego, US"},
]


class TransactionService:
    """Handles persistence, demo seeding, filtering, and analytics stats."""

    def __init__(self, db: DatabaseManager, ml_service: MLService) -> None:
        self.db = db
        self.ml = ml_service

    def seed_demo_transactions_if_empty(self) -> None:
        """
        If the database is empty on startup, score 32 realistic demonstration transactions
        across the past 7 days using the real trained ML model and SHAP explainer.
        """
        if self.db.count_transactions() > 0:
            return

        now = datetime.now(timezone.utc)
        for idx, raw in enumerate(DEMO_SEED_SCENARIOS):
            days_ago = idx % 7
            hours_offset = (idx * 3) % 24
            ts = (now - timedelta(days=days_ago, hours=hours_offset)).isoformat()
            txn_input = TransactionInput(**raw)
            txn_id = f"TXN-DEMO-{1001 + idx}"
            prediction = self.ml.predict_single(txn_input, transaction_id=txn_id, created_at=ts)
            self.save_prediction(prediction)

    def save_prediction(self, prediction: PredictionResponse) -> TransactionRecord:
        record = TransactionRecord(
            transaction_id=prediction.transaction_id,
            created_at=prediction.created_at,
            amount=prediction.transaction.amount,
            merchant_category=prediction.transaction.merchant_category,
            merchant_name=prediction.transaction.merchant_name or "Online Merchant",
            cardholder_id=prediction.transaction.cardholder_id or "CH-DEMO",
            location=prediction.transaction.location or "Unknown",
            fraud_probability=prediction.fraud_probability,
            confidence_score=prediction.confidence_score,
            is_fraud=prediction.is_fraud,
            risk_level=prediction.risk_level,
            model_name=prediction.model_name,
            features=prediction.transaction.model_dump(),
            top_contributions=prediction.explanation.top_contributions,
        )
        self.db.insert_transaction(record.model_dump())
        return record

    def list_transactions(
        self,
        q: Optional[str] = None,
        status: Optional[str] = None,
        risk_level: Optional[str] = None,
        merchant_category: Optional[str] = None,
        page: int = 1,
        page_size: int = 10,
    ) -> PaginatedTransactionsResponse:
        rows = self.db.list_all_transactions()

        if q:
            needle = q.strip().lower()
            rows = [
                r
                for r in rows
                if needle in r["transaction_id"].lower()
                or needle in r.get("merchant_name", "").lower()
                or needle in r.get("merchant_category", "").lower()
                or needle in r.get("cardholder_id", "").lower()
                or needle in r.get("location", "").lower()
            ]

        if status == "fraud":
            rows = [r for r in rows if r["is_fraud"] is True]
        elif status == "legitimate":
            rows = [r for r in rows if r["is_fraud"] is False]

        if risk_level and risk_level in {"Low", "Medium", "High"}:
            rows = [r for r in rows if r["risk_level"] == risk_level]

        if merchant_category and merchant_category != "all":
            rows = [r for r in rows if r["merchant_category"] == merchant_category]

        total = len(rows)
        total_pages = max((total + page_size - 1) // page_size, 1)
        safe_page = min(max(page, 1), total_pages)
        start = (safe_page - 1) * page_size
        end = start + page_size

        items = [TransactionRecord(**row) for row in rows[start:end]]
        return PaginatedTransactionsResponse(
            items=items,
            total=total,
            page=safe_page,
            page_size=page_size,
            total_pages=total_pages,
        )

    def explain_existing_transaction(self, transaction_id: str) -> Optional[ShapExplanationResponse]:
        doc = self.db.get_transaction(transaction_id)
        if not doc:
            return None
        txn_input = TransactionInput(**doc["features"])
        pred = self.ml.predict_single(
            txn_input,
            transaction_id=doc["transaction_id"],
            created_at=doc["created_at"],
        )
        return pred.explanation

    def get_dashboard_stats(self) -> DashboardStatsResponse:
        rows = self.db.list_all_transactions()
        total = len(rows)
        fraud_count = sum(1 for r in rows if r["is_fraud"])
        legit_count = total - fraud_count
        detection_rate = round((fraud_count / total) * 100, 2) if total > 0 else 0.0
        avg_amount = round(sum(float(r["amount"]) for r in rows) / total, 2) if total > 0 else 0.0
        high_risk_count = sum(1 for r in rows if r["risk_level"] == "High")

        # Group by date for fraud trend chart
        trend_buckets: Dict[str, Dict[str, Any]] = defaultdict(
            lambda: {"date": "", "fraudulent": 0, "legitimate": 0, "total": 0}
        )
        risk_counts = {"Low": 0, "Medium": 0, "High": 0}
        cat_buckets: Dict[str, Dict[str, Any]] = defaultdict(
            lambda: {"category": "", "total": 0, "fraud": 0}
        )

        for r in rows:
            date_key = str(r["created_at"])[:10]
            trend_buckets[date_key]["date"] = date_key
            trend_buckets[date_key]["total"] += 1
            if r["is_fraud"]:
                trend_buckets[date_key]["fraudulent"] += 1
            else:
                trend_buckets[date_key]["legitimate"] += 1

            rl = r.get("risk_level", "Low")
            if rl in risk_counts:
                risk_counts[rl] += 1

            cat = r.get("merchant_category", "other")
            cat_buckets[cat]["category"] = cat
            cat_buckets[cat]["total"] += 1
            if r["is_fraud"]:
                cat_buckets[cat]["fraud"] += 1

        fraud_trend = sorted(trend_buckets.values(), key=lambda x: x["date"])
        risk_distribution = [
            {"level": "Low", "count": risk_counts["Low"]},
            {"level": "Medium", "count": risk_counts["Medium"]},
            {"level": "High", "count": risk_counts["High"]},
        ]
        category_distribution = sorted(
            cat_buckets.values(), key=lambda x: x["total"], reverse=True
        )

        suspicious = [
            TransactionRecord(**r)
            for r in sorted(rows, key=lambda x: (x["fraud_probability"], x["created_at"]), reverse=True)
            if r["is_fraud"] or r["risk_level"] in {"High", "Medium"}
        ][:6]

        return DashboardStatsResponse(
            total_transactions=total,
            fraudulent_transactions=fraud_count,
            legitimate_transactions=legit_count,
            fraud_detection_rate=detection_rate,
            average_transaction_amount=avg_amount,
            high_risk_count=high_risk_count,
            storage_mode=self.db.mode,
            dataset_label=str(
                self.ml.metadata.get("dataset_label", "Synthetic Demonstration Dataset")
            ),
            selected_model=self.ml.selected_model,
            fraud_trend=fraud_trend,
            risk_distribution=risk_distribution,
            category_distribution=category_distribution,
            recent_suspicious_transactions=suspicious,
        )
