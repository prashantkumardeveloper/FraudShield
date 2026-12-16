"""Dataset loading, validation, and synthetic demonstration dataset generator."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Literal, Tuple

import numpy as np
import pandas as pd

MERCHANT_CATEGORIES = [
    "grocery",
    "retail",
    "restaurant",
    "travel",
    "electronics",
    "digital_goods",
    "gaming",
    "financial",
]

SYNTHETIC_REQUIRED_COLUMNS = [
    "amount",
    "hour_of_day",
    "distance_from_home_km",
    "distance_from_last_txn_km",
    "time_since_last_txn_mins",
    "txn_count_24h",
    "amount_to_avg_ratio",
    "merchant_risk_score",
    "device_trust_score",
    "card_present",
    "international_txn",
    "merchant_category",
    "is_fraud",
]


def generate_synthetic_fraud_dataset(
    n_samples: int = 15000,
    fraud_rate: float = 0.018,
    random_state: int = 42,
) -> pd.DataFrame:
    """
    Generate a clearly labelled synthetic credit card transaction dataset
    with realistic class imbalance, behavioral correlations, and mild data noise.
    """
    rng = np.random.default_rng(random_state)

    n_fraud = max(int(round(n_samples * fraud_rate)), 50)
    n_legit = n_samples - n_fraud

    # --- Legitimate transactions (including noisy legitimate travelers & high-value shoppers) ---
    legit_amount = np.round(rng.lognormal(mean=3.8, sigma=1.05, size=n_legit), 2)
    legit_amount = np.clip(legit_amount, 1.5, 4500.0)
    legit_hour = rng.choice(24, size=n_legit, p=_legit_hour_probs())
    legit_dist_home = np.round(rng.exponential(scale=28.0, size=n_legit), 2)
    legit_dist_last = np.round(rng.exponential(scale=14.0, size=n_legit), 2)
    legit_time_since = np.round(rng.exponential(scale=180.0, size=n_legit) + 1.0, 2)
    legit_txn_24h = rng.poisson(lam=2.4, size=n_legit) + 1
    legit_amt_ratio = np.round(np.clip(rng.lognormal(mean=0.1, sigma=0.60, size=n_legit), 0.15, 7.5), 2)
    legit_merch_risk = np.round(np.clip(rng.beta(a=2.2, b=5.0, size=n_legit), 0.02, 0.92), 3)
    legit_dev_trust = np.round(np.clip(rng.beta(a=5.8, b=2.2, size=n_legit), 0.12, 0.99), 3)
    legit_card_present = rng.binomial(1, p=0.62, size=n_legit)
    legit_intl = rng.binomial(1, p=0.11, size=n_legit)
    legit_cat = rng.choice(
        MERCHANT_CATEGORIES,
        size=n_legit,
        p=[0.22, 0.20, 0.18, 0.10, 0.11, 0.08, 0.05, 0.06],
    )

    # Inject ~5% legitimate international/travel edge cases to create realistic class overlap
    travel_mask = rng.random(n_legit) < 0.05
    legit_dist_home[travel_mask] = np.round(rng.uniform(120, 900, size=travel_mask.sum()), 2)
    legit_intl[travel_mask] = 1
    legit_amt_ratio[travel_mask] = np.round(rng.uniform(2.0, 5.5, size=travel_mask.sum()), 2)

    # --- Fraudulent transactions (mix of overt attacks, stealthy fraud, and non-linear risk) ---
    is_stealth = rng.random(n_fraud) < 0.28
    fraud_amount = np.round(
        np.where(
            is_stealth,
            rng.lognormal(mean=4.3, sigma=0.85, size=n_fraud),
            rng.lognormal(mean=5.4, sigma=0.95, size=n_fraud),
        ),
        2,
    )
    fraud_amount = np.clip(fraud_amount, 6.0, 9500.0)
    fraud_hour = rng.choice(24, size=n_fraud, p=_fraud_hour_probs())
    fraud_dist_home = np.round(
        np.where(is_stealth, rng.exponential(scale=45.0, size=n_fraud), rng.lognormal(mean=4.4, sigma=1.15, size=n_fraud)),
        2,
    )
    fraud_dist_last = np.round(
        np.where(is_stealth, rng.exponential(scale=25.0, size=n_fraud), rng.lognormal(mean=3.8, sigma=1.20, size=n_fraud)),
        2,
    )
    fraud_time_since = np.round(
        np.where(is_stealth, rng.exponential(scale=65.0, size=n_fraud) + 2.0, np.clip(rng.exponential(scale=18.0, size=n_fraud), 0.2, 180.0)),
        2,
    )
    fraud_txn_24h = np.where(is_stealth, rng.poisson(lam=3.5, size=n_fraud) + 1, rng.poisson(lam=6.2, size=n_fraud) + 2)
    fraud_amt_ratio = np.round(
        np.where(is_stealth, rng.uniform(1.1, 3.6, size=n_fraud), np.clip(rng.lognormal(mean=1.2, sigma=0.65, size=n_fraud), 0.5, 14.0)),
        2,
    )
    fraud_merch_risk = np.round(np.clip(rng.beta(a=4.2, b=2.6, size=n_fraud), 0.12, 0.99), 3)
    fraud_dev_trust = np.round(
        np.where(is_stealth, rng.uniform(0.28, 0.72, size=n_fraud), np.clip(rng.beta(a=1.9, b=4.2, size=n_fraud), 0.02, 0.88)),
        3,
    )
    fraud_card_present = rng.binomial(1, p=0.20, size=n_fraud)
    fraud_intl = rng.binomial(1, p=0.52, size=n_fraud)
    fraud_cat = rng.choice(
        MERCHANT_CATEGORIES,
        size=n_fraud,
        p=[0.05, 0.11, 0.05, 0.15, 0.22, 0.19, 0.12, 0.11],
    )

    df_legit = pd.DataFrame(
        {
            "amount": legit_amount,
            "hour_of_day": legit_hour,
            "distance_from_home_km": legit_dist_home,
            "distance_from_last_txn_km": legit_dist_last,
            "time_since_last_txn_mins": legit_time_since,
            "txn_count_24h": legit_txn_24h,
            "amount_to_avg_ratio": legit_amt_ratio,
            "merchant_risk_score": legit_merch_risk,
            "device_trust_score": legit_dev_trust,
            "card_present": legit_card_present,
            "international_txn": legit_intl,
            "merchant_category": legit_cat,
            "is_fraud": np.zeros(n_legit, dtype=int),
        }
    )

    df_fraud = pd.DataFrame(
        {
            "amount": fraud_amount,
            "hour_of_day": fraud_hour,
            "distance_from_home_km": fraud_dist_home,
            "distance_from_last_txn_km": fraud_dist_last,
            "time_since_last_txn_mins": fraud_time_since,
            "txn_count_24h": fraud_txn_24h,
            "amount_to_avg_ratio": fraud_amt_ratio,
            "merchant_risk_score": fraud_merch_risk,
            "device_trust_score": fraud_dev_trust,
            "card_present": fraud_card_present,
            "international_txn": fraud_intl,
            "merchant_category": fraud_cat,
            "is_fraud": np.ones(n_fraud, dtype=int),
        }
    )

    df = pd.concat([df_legit, df_fraud], ignore_index=True)
    df = df.sample(frac=1.0, random_state=random_state).reset_index(drop=True)

    # Inject mild realistic missing values (~0.4%) to validate cleaning & imputation
    for col in ["distance_from_home_km", "device_trust_score", "time_since_last_txn_mins"]:
        mask = rng.random(len(df)) < 0.004
        df.loc[mask, col] = np.nan

    cat_mask = rng.random(len(df)) < 0.003
    df.loc[cat_mask, "merchant_category"] = np.nan

    # Inject a handful of duplicate rows to validate deduplication
    dup_rows = df.sample(n=15, random_state=random_state)
    df = pd.concat([df, dup_rows], ignore_index=True)

    return df


def _legit_hour_probs() -> np.ndarray:
    weights = np.array(
        [
            0.012, 0.008, 0.006, 0.005, 0.007, 0.012,
            0.024, 0.042, 0.056, 0.065, 0.068, 0.070,
            0.072, 0.068, 0.064, 0.062, 0.064, 0.068,
            0.068, 0.058, 0.048, 0.036, 0.024, 0.013,
        ]
    )
    return weights / weights.sum()


def _fraud_hour_probs() -> np.ndarray:
    weights = np.array(
        [
            0.085, 0.092, 0.098, 0.095, 0.082, 0.060,
            0.030, 0.022, 0.022, 0.024, 0.026, 0.028,
            0.028, 0.028, 0.028, 0.030, 0.030, 0.032,
            0.032, 0.034, 0.036, 0.040, 0.054, 0.064,
        ]
    )
    return weights / weights.sum()


def load_dataset(
    datasets_dir: str | Path | None = None,
) -> Tuple[pd.DataFrame, Literal["kaggle_ulb", "synthetic_demonstration"]]:
    """
    Load the Kaggle creditcard.csv dataset if available; otherwise return the
    clearly labelled synthetic demonstration dataset.
    """
    env_path = os.getenv("CREDITCARD_CSV_PATH")
    if env_path and Path(env_path).is_file():
        df = pd.read_csv(env_path)
        validate_dataset(df, mode="kaggle_ulb")
        return df, "kaggle_ulb"

    if datasets_dir is not None:
        candidate = Path(datasets_dir) / "creditcard.csv"
        if candidate.is_file():
            df = pd.read_csv(candidate)
            validate_dataset(df, mode="kaggle_ulb")
            return df, "kaggle_ulb"

    df = generate_synthetic_fraud_dataset()
    validate_dataset(df, mode="synthetic_demonstration")
    return df, "synthetic_demonstration"


def validate_dataset(df: pd.DataFrame, mode: str) -> None:
    """Validate that required schema columns and target classes exist."""
    if df.empty:
        raise ValueError("Loaded dataset is empty.")

    if mode == "kaggle_ulb":
        required = {"Time", "Amount", "Class"} | {f"V{i}" for i in range(1, 29)}
        missing = required - set(df.columns)
        if missing:
            raise ValueError(f"Kaggle ULB dataset missing columns: {sorted(missing)}")
        if df["Class"].nunique() < 2:
            raise ValueError("Target column 'Class' must contain both 0 and 1.")
    else:
        missing = set(SYNTHETIC_REQUIRED_COLUMNS) - set(df.columns)
        if missing:
            raise ValueError(f"Synthetic dataset missing columns: {sorted(missing)}")
        if df["is_fraud"].nunique() < 2:
            raise ValueError("Target column 'is_fraud' must contain both 0 and 1.")
