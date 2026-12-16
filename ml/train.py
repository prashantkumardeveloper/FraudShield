"""Reproducible FraudShield ML training script."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict

import joblib
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from xgboost import XGBClassifier

from ml.data_loader import load_dataset
from ml.evaluate import (
    compute_and_save_shap_summary,
    compute_eda_summary,
    evaluate_classifier,
    generate_eda_plots,
    generate_model_comparison_plots,
)
from ml.preprocess import prepare_training_data


def train_and_export(
    project_root: str | Path | None = None,
    random_state: int = 42,
) -> Dict[str, Any]:
    """
    Execute the complete end-to-end FraudShield ML pipeline:
    1. Load & validate dataset (Kaggle creditcard.csv or clearly labelled synthetic dataset)
    2. EDA summary & visualizations
    3. Leakage-free preprocessing, stratified split, and training-only SMOTE
    4. Train Logistic Regression, Random Forest, and XGBoost
    5. Evaluate with imbalanced-aware metrics (PR-AUC, ROC-AUC, F1, Precision, Recall, CM)
    6. Select best model via PR-AUC (with F1 tie-breaker)
    7. Compute SHAP global explanations & save artifacts
    """
    root = Path(project_root) if project_root else Path(__file__).resolve().parent.parent
    datasets_dir = root / "datasets"
    artifacts_dir = root / "backend" / "artifacts"
    plots_dir = artifacts_dir / "plots"
    artifacts_dir.mkdir(parents=True, exist_ok=True)
    plots_dir.mkdir(parents=True, exist_ok=True)

    print("[1/6] Loading and validating dataset...")
    df, dataset_source = load_dataset(datasets_dir=datasets_dir)
    target_col = "Class" if dataset_source == "kaggle_ulb" else "is_fraud"
    print(f"      Dataset source: {dataset_source} | Raw rows: {len(df):,}")

    print("[2/6] Running EDA and generating exploratory plots...")
    eda_summary = compute_eda_summary(df, target_col=target_col)
    generate_eda_plots(df, plots_dir=plots_dir, target_col=target_col)

    print("[3/6] Preprocessing, stratified split, and training-only SMOTE...")
    prepared = prepare_training_data(
        df,
        mode=dataset_source,
        test_size=0.20,
        smote_sampling_strategy=0.35,
        random_state=random_state,
    )
    train_fraud_before = int((prepared.y_train == 1).sum())
    train_legit_before = int((prepared.y_train == 0).sum())
    train_fraud_after = int((prepared.y_train_resampled == 1).sum())
    train_legit_after = int((prepared.y_train_resampled == 0).sum())

    print(
        f"      Train before SMOTE -> Legit: {train_legit_before:,}, Fraud: {train_fraud_before:,} | "
        f"After SMOTE -> Legit: {train_legit_after:,}, Fraud: {train_fraud_after:,}"
    )

    print("[4/6] Training Logistic Regression, Random Forest, and XGBoost...")
    models = {
        "Logistic Regression": LogisticRegression(
            max_iter=1000,
            C=1.0,
            random_state=random_state,
        ),
        "Random Forest": RandomForestClassifier(
            n_estimators=200,
            max_depth=12,
            min_samples_leaf=4,
            random_state=random_state,
            n_jobs=-1,
        ),
        "XGBoost": XGBClassifier(
            n_estimators=220,
            max_depth=5,
            learning_rate=0.06,
            subsample=0.85,
            colsample_bytree=0.85,
            eval_metric="logloss",
            random_state=random_state,
            n_jobs=-1,
        ),
    }

    evaluation_results = []
    trained_models = {}
    for name, clf in models.items():
        clf.fit(prepared.X_train_resampled, prepared.y_train_resampled)
        trained_models[name] = clf
        metrics = evaluate_classifier(name, clf, prepared.X_test_transformed, prepared.y_test)
        evaluation_results.append(metrics)
        print(
            f"      {name:20s} | PR-AUC: {metrics['pr_auc']:.4f} | "
            f"ROC-AUC: {metrics['roc_auc']:.4f} | F1: {metrics['f1_score']:.4f} | "
            f"Recall: {metrics['recall']:.4f} | Precision: {metrics['precision']:.4f}"
        )

    print("[5/6] Selecting best model using PR-AUC (primary) and F1 (secondary)...")
    best_result = max(evaluation_results, key=lambda r: (r["pr_auc"], r["f1_score"]))
    best_model_name = best_result["model_name"]
    best_model = trained_models[best_model_name]
    print(f"      Selected model: {best_model_name} (PR-AUC={best_result['pr_auc']:.4f})")

    generate_model_comparison_plots(evaluation_results, plots_dir=plots_dir)

    print("[6/6] Computing SHAP global explanations & saving serialized artifacts...")
    shap_summary = compute_and_save_shap_summary(
        model=best_model,
        model_name=best_model_name,
        X_train_background=prepared.X_train_transformed,
        X_test=prepared.X_test_transformed,
        feature_names=prepared.feature_names,
        plots_dir=plots_dir,
        sample_size=400,
        random_state=random_state,
    )

    joblib.dump(best_model, artifacts_dir / "model.joblib")
    joblib.dump(prepared.preprocessor, artifacts_dir / "preprocessor.joblib")

    metadata = {
        "project": "FraudShield",
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "dataset_source": dataset_source,
        "dataset_label": (
            "Public Credit Card Fraud Dataset (Kaggle ULB)"
            if dataset_source == "kaggle_ulb"
            else "Synthetic Demonstration Credit Card Fraud Dataset (15,000 samples)"
        ),
        "selection_criterion": "PR-AUC (Average Precision) with F1-score tie-breaker",
        "selected_model": best_model_name,
        "feature_names": prepared.feature_names,
        "cleaning_report": prepared.cleaning_report,
        "eda_summary": eda_summary,
        "split_summary": {
            "train_size_before_smote": int(len(prepared.y_train)),
            "train_legit_before_smote": train_legit_before,
            "train_fraud_before_smote": train_fraud_before,
            "train_size_after_smote": int(len(prepared.y_train_resampled)),
            "train_legit_after_smote": train_legit_after,
            "train_fraud_after_smote": train_fraud_after,
            "test_size": int(len(prepared.y_test)),
            "test_legit": int((prepared.y_test == 0).sum()),
            "test_fraud": int((prepared.y_test == 1).sum()),
            "smote_applied_to_test": False,
        },
        "models": evaluation_results,
    }

    with open(artifacts_dir / "metadata.json", "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    with open(artifacts_dir / "shap_summary.json", "w", encoding="utf-8") as f:
        json.dump(shap_summary, f, indent=2)

    print("Training complete. Artifacts saved to:", artifacts_dir)
    return metadata


if __name__ == "__main__":
    train_and_export()
