"""Integration tests for all FraudShield FastAPI endpoints."""

from __future__ import annotations

from fastapi.testclient import TestClient


HIGH_RISK_TXN = {
    "amount": 2450.0,
    "hour_of_day": 2,
    "distance_from_home_km": 740.0,
    "distance_from_last_txn_km": 520.0,
    "time_since_last_txn_mins": 4.0,
    "txn_count_24h": 11,
    "amount_to_avg_ratio": 7.4,
    "merchant_risk_score": 0.85,
    "device_trust_score": 0.12,
    "card_present": 0,
    "international_txn": 1,
    "merchant_category": "electronics",
    "cardholder_id": "CH-TEST-HIGH",
    "merchant_name": "Offshore Tech Shop",
    "location": "London, UK",
}

LOW_RISK_TXN = {
    "amount": 42.50,
    "hour_of_day": 14,
    "distance_from_home_km": 3.2,
    "distance_from_last_txn_km": 1.8,
    "time_since_last_txn_mins": 280.0,
    "txn_count_24h": 2,
    "amount_to_avg_ratio": 0.9,
    "merchant_risk_score": 0.12,
    "device_trust_score": 0.95,
    "card_present": 1,
    "international_txn": 0,
    "merchant_category": "grocery",
    "cardholder_id": "CH-TEST-LOW",
    "merchant_name": "Neighborhood Grocer",
    "location": "Seattle, US",
}


def test_health_endpoint(client: TestClient) -> None:
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "healthy"
    assert body["model_loaded"] is True
    assert body["storage_mode"] in {"mongodb", "demo_fallback"}
    assert "risk_thresholds" in body


def test_dashboard_stats_endpoint(client: TestClient) -> None:
    res = client.get("/api/dashboard/stats")
    assert res.status_code == 200
    body = res.json()
    assert body["total_transactions"] >= 20
    assert body["fraudulent_transactions"] >= 1
    assert body["legitimate_transactions"] >= 1
    assert len(body["fraud_trend"]) >= 1
    assert len(body["risk_distribution"]) == 3


def test_transactions_list_search_and_pagination(client: TestClient) -> None:
    res = client.get("/api/transactions?page=1&page_size=5")
    assert res.status_code == 200
    body = res.json()
    assert len(body["items"]) <= 5
    assert body["page"] == 1
    assert body["total"] >= 20

    # Filter fraud only
    fraud_res = client.get("/api/transactions?status=fraud&page_size=20")
    assert fraud_res.status_code == 200
    for item in fraud_res.json()["items"]:
        assert item["is_fraud"] is True


def test_predict_high_and_low_risk_and_explain(client: TestClient) -> None:
    high_res = client.post("/api/predict", json=HIGH_RISK_TXN)
    assert high_res.status_code == 200
    high_body = high_res.json()
    assert high_body["fraud_probability"] >= 0.5
    assert high_body["risk_level"] in {"Medium", "High"}
    assert len(high_body["explanation"]["top_contributions"]) >= 3
    assert "not standalone proof of fraud" in high_body["explanation"]["disclaimer"].lower()

    low_res = client.post("/api/predict", json=LOW_RISK_TXN)
    assert low_res.status_code == 200
    low_body = low_res.json()
    assert low_body["fraud_probability"] < 0.5
    assert low_body["risk_level"] == "Low"
    assert low_body["is_fraud"] is False

    # Explain stored transaction via POST /api/explain/{transaction_id}
    txn_id = high_body["transaction_id"]
    exp_res = client.post(f"/api/explain/{txn_id}")
    assert exp_res.status_code == 200
    exp_body = exp_res.json()
    assert exp_body["transaction_id"] == txn_id
    assert len(exp_body["top_contributions"]) >= 3


def test_explain_not_found(client: TestClient) -> None:
    res = client.post("/api/explain/TXN-NON-EXISTENT-999")
    assert res.status_code == 404


def test_batch_predict_and_validation(client: TestClient) -> None:
    res = client.post(
        "/api/predict/batch",
        json={"transactions": [HIGH_RISK_TXN, LOW_RISK_TXN]},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["total"] == 2
    assert len(body["results"]) == 2

    # Invalid negative amount should fail Pydantic validation (422)
    invalid = dict(LOW_RISK_TXN, amount=-50.0)
    bad_res = client.post("/api/predict", json=invalid)
    assert bad_res.status_code == 422


def test_model_metrics_and_feature_importance(client: TestClient) -> None:
    metrics_res = client.get("/api/model/metrics")
    assert metrics_res.status_code == 200
    metrics_body = metrics_res.json()
    assert len(metrics_body["models"]) >= 3
    assert metrics_body["split_summary"]["smote_applied_to_test"] is False

    imp_res = client.get("/api/model/feature-importance")
    assert imp_res.status_code == 200
    imp_body = imp_res.json()
    assert len(imp_body["global_importance"]) >= 5
