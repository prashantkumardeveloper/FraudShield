"""Data cleaning, feature engineering, stratified splitting, and leakage-free preprocessing."""

from __future__ import annotations

from dataclasses import dataclass
from typing import List, Tuple

import numpy as np
import pandas as pd
from imblearn.over_sampling import SMOTE
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, RobustScaler

RAW_NUMERIC_FEATURES = [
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
]

ENGINEERED_NUMERIC_FEATURES = [
    "amount_log",
    "is_night_txn",
    "velocity_km_per_min",
    "high_amount_ratio_flag",
    "untrusted_cnp_flag",
]

CATEGORICAL_FEATURES = ["merchant_category"]


@dataclass
class PreparedData:
    X_train_raw: pd.DataFrame
    X_test_raw: pd.DataFrame
    X_train_transformed: np.ndarray
    X_test_transformed: np.ndarray
    X_train_resampled: np.ndarray
    y_train: np.ndarray
    y_train_resampled: np.ndarray
    y_test: np.ndarray
    preprocessor: ColumnTransformer
    feature_names: List[str]
    cleaning_report: dict


def clean_dataset(df: pd.DataFrame, target_col: str = "is_fraud") -> Tuple[pd.DataFrame, dict]:
    """
    Perform deterministic data cleaning without computing dataset-wide statistics
    that could leak into the test set.
    """
    initial_rows = len(df)
    missing_before = {col: int(df[col].isna().sum()) for col in df.columns if df[col].isna().sum() > 0}

    cleaned = df.drop_duplicates().reset_index(drop=True)
    duplicates_removed = initial_rows - len(cleaned)

    # Ensure target has no NaNs and is integer 0/1
    cleaned = cleaned.dropna(subset=[target_col]).copy()
    cleaned[target_col] = cleaned[target_col].astype(int)

    # Enforce physical domain bounds row-wise
    for non_neg_col in ["amount", "distance_from_home_km", "distance_from_last_txn_km"]:
        if non_neg_col in cleaned.columns:
            cleaned[non_neg_col] = cleaned[non_neg_col].clip(lower=0.0)

    if "hour_of_day" in cleaned.columns:
        cleaned["hour_of_day"] = cleaned["hour_of_day"].clip(lower=0, upper=23)

    if "time_since_last_txn_mins" in cleaned.columns:
        cleaned["time_since_last_txn_mins"] = cleaned["time_since_last_txn_mins"].clip(lower=0.1)

    report = {
        "initial_rows": int(initial_rows),
        "duplicates_removed": int(duplicates_removed),
        "rows_after_cleaning": int(len(cleaned)),
        "missing_values_detected": missing_before,
    }
    return cleaned, report


def engineer_features(df: pd.DataFrame, mode: str = "synthetic_demonstration") -> pd.DataFrame:
    """
    Create deterministic row-level engineered features.
    Row-level transformations do not leak cross-sample statistics.
    """
    out = df.copy()
    if mode == "kaggle_ulb":
        amount = out["Amount"].fillna(0.0).clip(lower=0.0)
        out["amount_log"] = np.log1p(amount)
        out["hour_of_day"] = ((out["Time"] / 3600.0) % 24).astype(int)
        out["is_night_txn"] = ((out["hour_of_day"] >= 0) & (out["hour_of_day"] <= 5)).astype(int)
        return out

    amount = out["amount"].fillna(0.0).clip(lower=0.0)
    hour = out["hour_of_day"].fillna(12)
    dist_last = out["distance_from_last_txn_km"].fillna(0.0).clip(lower=0.0)
    time_since = out["time_since_last_txn_mins"].fillna(60.0).clip(lower=0.5)
    amt_ratio = out["amount_to_avg_ratio"].fillna(1.0)
    card_present = out["card_present"].fillna(1)
    dev_trust = out["device_trust_score"].fillna(0.75)

    out["amount_log"] = np.log1p(amount)
    out["is_night_txn"] = ((hour >= 0) & (hour <= 5)).astype(int)
    out["velocity_km_per_min"] = np.round(dist_last / np.maximum(time_since, 0.5), 4)
    out["high_amount_ratio_flag"] = (amt_ratio >= 3.0).astype(int)
    out["untrusted_cnp_flag"] = ((card_present == 0) & (dev_trust < 0.45)).astype(int)
    return out


def build_preprocessor(numeric_cols: List[str], categorical_cols: List[str]) -> ColumnTransformer:
    """Build a scikit-learn ColumnTransformer with median/mode imputation + RobustScaler."""
    numeric_pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", RobustScaler()),
        ]
    )
    transformers = [("num", numeric_pipeline, numeric_cols)]

    if categorical_cols:
        categorical_pipeline = Pipeline(
            steps=[
                ("imputer", SimpleImputer(strategy="most_frequent")),
                ("onehot", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
            ]
        )
        transformers.append(("cat", categorical_pipeline, categorical_cols))

    return ColumnTransformer(transformers=transformers, remainder="drop")


def prepare_training_data(
    df: pd.DataFrame,
    mode: str = "synthetic_demonstration",
    test_size: float = 0.20,
    smote_sampling_strategy: float = 0.35,
    random_state: int = 42,
) -> PreparedData:
    """
    Clean, split with stratification, fit preprocessing ONLY on training data,
    and apply SMOTE ONLY to training data to strictly prevent data leakage.
    """
    target_col = "Class" if mode == "kaggle_ulb" else "is_fraud"
    cleaned, cleaning_report = clean_dataset(df, target_col=target_col)
    featured = engineer_features(cleaned, mode=mode)

    if mode == "kaggle_ulb":
        numeric_cols = ["Amount", "amount_log", "hour_of_day", "is_night_txn"] + [
            f"V{i}" for i in range(1, 29)
        ]
        categorical_cols: List[str] = []
    else:
        numeric_cols = RAW_NUMERIC_FEATURES + ENGINEERED_NUMERIC_FEATURES
        categorical_cols = CATEGORICAL_FEATURES

    X = featured[numeric_cols + categorical_cols].copy()
    y = featured[target_col].to_numpy()

    # 1. Stratified Train/Test Split BEFORE any statistical fitting
    X_train_raw, X_test_raw, y_train, y_test = train_test_split(
        X,
        y,
        test_size=test_size,
        stratify=y,
        random_state=random_state,
    )

    # 2. Fit preprocessor strictly on X_train_raw
    preprocessor = build_preprocessor(numeric_cols, categorical_cols)
    X_train_transformed = preprocessor.fit_transform(X_train_raw)
    X_test_transformed = preprocessor.transform(X_test_raw)

    feature_names = _extract_feature_names(preprocessor, numeric_cols, categorical_cols)

    # 3. Apply SMOTE strictly to training set
    smote = SMOTE(
        sampling_strategy=smote_sampling_strategy,
        random_state=random_state,
    )
    X_train_resampled, y_train_resampled = smote.fit_resample(X_train_transformed, y_train)

    return PreparedData(
        X_train_raw=X_train_raw,
        X_test_raw=X_test_raw,
        X_train_transformed=X_train_transformed,
        X_test_transformed=X_test_transformed,
        X_train_resampled=X_train_resampled,
        y_train=y_train,
        y_train_resampled=y_train_resampled,
        y_test=y_test,
        preprocessor=preprocessor,
        feature_names=feature_names,
        cleaning_report=cleaning_report,
    )


def _extract_feature_names(
    preprocessor: ColumnTransformer,
    numeric_cols: List[str],
    categorical_cols: List[str],
) -> List[str]:
    names = list(numeric_cols)
    if categorical_cols:
        ohe: OneHotEncoder = preprocessor.named_transformers_["cat"].named_steps["onehot"]
        names.extend(list(ohe.get_feature_names_out(categorical_cols)))
    return names
