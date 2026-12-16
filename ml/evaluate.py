"""Model evaluation, EDA analytics, plot generation, and SHAP global explainability."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
import shap
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)


def compute_eda_summary(df: pd.DataFrame, target_col: str = "is_fraud") -> Dict[str, Any]:
    """Compute exploratory data analysis summary and class imbalance statistics."""
    total = int(len(df))
    fraud_count = int((df[target_col] == 1).sum())
    legit_count = int((df[target_col] == 0).sum())
    imbalance_ratio = round(legit_count / max(fraud_count, 1), 2)

    amount_col = "Amount" if "Amount" in df.columns else "amount"
    fraud_df = df[df[target_col] == 1]
    legit_df = df[df[target_col] == 0]

    summary: Dict[str, Any] = {
        "total_records": total,
        "fraud_count": fraud_count,
        "legitimate_count": legit_count,
        "fraud_percentage": round((fraud_count / max(total, 1)) * 100, 4),
        "imbalance_ratio": imbalance_ratio,
        "amount_stats": {
            "overall_mean": round(float(df[amount_col].mean()), 2),
            "overall_median": round(float(df[amount_col].median()), 2),
            "legit_mean": round(float(legit_df[amount_col].mean()), 2),
            "legit_median": round(float(legit_df[amount_col].median()), 2),
            "fraud_mean": round(float(fraud_df[amount_col].mean()), 2),
            "fraud_median": round(float(fraud_df[amount_col].median()), 2),
        },
    }

    if "merchant_category" in df.columns:
        cat_rates = (
            df.groupby("merchant_category", dropna=True)[target_col]
            .agg(["count", "sum", "mean"])
            .reset_index()
        )
        summary["category_fraud_rates"] = [
            {
                "category": str(row["merchant_category"]),
                "transactions": int(row["count"]),
                "fraud_count": int(row["sum"]),
                "fraud_rate": round(float(row["mean"]) * 100, 2),
            }
            for _, row in cat_rates.sort_values("mean", ascending=False).iterrows()
        ]

    return summary


def generate_eda_plots(
    df: pd.DataFrame,
    plots_dir: Path,
    target_col: str = "is_fraud",
) -> None:
    """Generate EDA plots (class imbalance, feature distributions, correlation heatmap)."""
    plots_dir.mkdir(parents=True, exist_ok=True)
    sns.set_theme(style="whitegrid")

    # 1. Class Imbalance Plot
    fig, ax = plt.subplots(figsize=(7, 4.2))
    counts = df[target_col].value_counts().sort_index()
    bars = ax.bar(
        ["Legitimate (0)", "Fraudulent (1)"],
        [int(counts.get(0, 0)), int(counts.get(1, 0))],
        color=["#0ea5e9", "#ef4444"],
        width=0.5,
    )
    ax.set_title("Transaction Class Distribution (Imbalance Analysis)", fontsize=12, fontweight="bold")
    ax.set_ylabel("Number of Transactions")
    for bar in bars:
        h = bar.get_height()
        ax.text(bar.get_x() + bar.get_width() / 2, h + max(counts) * 0.015, f"{h:,}", ha="center", fontweight="bold")
    plt.tight_layout()
    fig.savefig(plots_dir / "eda_class_imbalance.png", dpi=160)
    plt.close(fig)

    # 2. Amount & Trust Distribution by Class (if synthetic schema)
    amount_col = "Amount" if "Amount" in df.columns else "amount"
    fig, axes = plt.subplots(1, 2 if "device_trust_score" in df.columns else 1, figsize=(11, 4.2))
    if not isinstance(axes, np.ndarray):
        axes = np.array([axes])

    plot_df = df.copy()
    plot_df["ClassLabel"] = plot_df[target_col].map({0: "Legitimate", 1: "Fraudulent"})
    sns.boxplot(data=plot_df, x="ClassLabel", y=amount_col, hue="ClassLabel", legend=False, palette={"Legitimate": "#0ea5e9", "Fraudulent": "#ef4444"}, ax=axes[0])
    axes[0].set_yscale("log")
    axes[0].set_title("Transaction Amount (Log Scale) by Class", fontweight="bold")
    axes[0].set_xlabel("")
    axes[0].set_ylabel("Amount ($)")

    if "device_trust_score" in df.columns and len(axes) > 1:
        sns.kdeplot(data=plot_df, x="device_trust_score", hue="ClassLabel", common_norm=False, palette={"Legitimate": "#0ea5e9", "Fraudulent": "#ef4444"}, fill=True, alpha=0.25, ax=axes[1])
        axes[1].set_title("Device Trust Score Distribution by Class", fontweight="bold")
        axes[1].set_xlabel("Device Trust Score")

    plt.tight_layout()
    fig.savefig(plots_dir / "eda_feature_distributions.png", dpi=160)
    plt.close(fig)

    # 3. Correlation Heatmap (numeric columns)
    numeric_df = df.select_dtypes(include=[np.number]).copy()
    if numeric_df.shape[1] > 14:
        corr_with_target = numeric_df.corr()[target_col].abs().sort_values(ascending=False).head(12).index
        numeric_df = numeric_df[corr_with_target]
    fig, ax = plt.subplots(figsize=(9.5, 7.5))
    corr = numeric_df.corr()
    sns.heatmap(corr, cmap="RdBu_r", center=0, annot=True, fmt=".2f", linewidths=0.4, annot_kws={"size": 7.5}, ax=ax)
    ax.set_title("Feature Correlation Matrix", fontsize=12, fontweight="bold")
    plt.tight_layout()
    fig.savefig(plots_dir / "eda_correlation_heatmap.png", dpi=160)
    plt.close(fig)


def evaluate_classifier(
    name: str,
    model: Any,
    X_test: np.ndarray,
    y_test: np.ndarray,
) -> Dict[str, Any]:
    """Evaluate a trained binary classifier on held-out test data."""
    y_pred = model.predict(X_test)
    if hasattr(model, "predict_proba"):
        y_prob = model.predict_proba(X_test)[:, 1]
    else:
        scores = model.decision_function(X_test)
        y_prob = 1.0 / (1.0 + np.exp(-scores))

    cm = confusion_matrix(y_test, y_pred)
    tn, fp, fn, tp = (int(cm[0, 0]), int(cm[0, 1]), int(cm[1, 0]), int(cm[1, 1]))

    fpr, tpr, _ = roc_curve(y_test, y_prob)
    prec_curve, rec_curve, _ = precision_recall_curve(y_test, y_prob)

    return {
        "model_name": name,
        "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "precision": round(float(precision_score(y_test, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_test, y_pred, zero_division=0)), 4),
        "f1_score": round(float(f1_score(y_test, y_pred, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, y_prob)), 4),
        "pr_auc": round(float(average_precision_score(y_test, y_prob)), 4),
        "confusion_matrix": {
            "tn": tn,
            "fp": fp,
            "fn": fn,
            "tp": tp,
        },
        "roc_curve": _downsample_curve(fpr, tpr, x_key="fpr", y_key="tpr"),
        "pr_curve": _downsample_curve(rec_curve[::-1], prec_curve[::-1], x_key="recall", y_key="precision"),
    }


def _downsample_curve(
    x_vals: np.ndarray,
    y_vals: np.ndarray,
    x_key: str,
    y_key: str,
    max_points: int = 60,
) -> List[Dict[str, float]]:
    if len(x_vals) > max_points:
        indices = np.linspace(0, len(x_vals) - 1, max_points, dtype=int)
        x_vals = x_vals[indices]
        y_vals = y_vals[indices]
    return [
        {x_key: round(float(x), 4), y_key: round(float(y), 4)}
        for x, y in zip(x_vals, y_vals)
    ]


def generate_model_comparison_plots(
    results: List[Dict[str, Any]],
    plots_dir: Path,
) -> None:
    """Plot comparative bar chart and overlaid ROC / Precision-Recall curves."""
    plots_dir.mkdir(parents=True, exist_ok=True)
    sns.set_theme(style="whitegrid")

    # 1. Metrics comparison bar chart
    metric_keys = ["precision", "recall", "f1_score", "roc_auc", "pr_auc"]
    rows = []
    for res in results:
        for mk in metric_keys:
            rows.append(
                {
                    "Model": res["model_name"],
                    "Metric": mk.upper().replace("_", "-"),
                    "Score": res[mk],
                }
            )
    comp_df = pd.DataFrame(rows)
    fig, ax = plt.subplots(figsize=(9, 4.8))
    sns.barplot(data=comp_df, x="Metric", y="Score", hue="Model", ax=ax, palette="viridis")
    ax.set_ylim(0, 1.08)
    ax.set_title("Model Performance Comparison (Held-Out Test Set)", fontsize=12, fontweight="bold")
    plt.tight_layout()
    fig.savefig(plots_dir / "model_comparison.png", dpi=160)
    plt.close(fig)

    # 2. ROC & PR Curves
    fig, axes = plt.subplots(1, 2, figsize=(11.5, 4.6))
    colors = ["#6366f1", "#0ea5e9", "#10b981"]

    for idx, res in enumerate(results):
        c = colors[idx % len(colors)]
        roc_pts = res["roc_curve"]
        axes[0].plot(
            [p["fpr"] for p in roc_pts],
            [p["tpr"] for p in roc_pts],
            label=f"{res['model_name']} (AUC={res['roc_auc']:.3f})",
            color=c,
            linewidth=2,
        )
        pr_pts = res["pr_curve"]
        axes[1].plot(
            [p["recall"] for p in pr_pts],
            [p["precision"] for p in pr_pts],
            label=f"{res['model_name']} (PR-AUC={res['pr_auc']:.3f})",
            color=c,
            linewidth=2,
        )

    axes[0].plot([0, 1], [0, 1], linestyle="--", color="#94a3b8", linewidth=1)
    axes[0].set_title("ROC Curve Comparison", fontweight="bold")
    axes[0].set_xlabel("False Positive Rate")
    axes[0].set_ylabel("True Positive Rate")
    axes[0].legend(loc="lower right", fontsize=8.5)

    axes[1].set_title("Precision-Recall Curve (Imbalanced Fraud Focus)", fontweight="bold")
    axes[1].set_xlabel("Recall")
    axes[1].set_ylabel("Precision")
    axes[1].legend(loc="lower left", fontsize=8.5)

    plt.tight_layout()
    fig.savefig(plots_dir / "roc_pr_curves.png", dpi=160)
    plt.close(fig)


def compute_and_save_shap_summary(
    model: Any,
    model_name: str,
    X_train_background: np.ndarray,
    X_test: np.ndarray,
    feature_names: List[str],
    plots_dir: Path,
    sample_size: int = 400,
    random_state: int = 42,
) -> Dict[str, Any]:
    """
    Compute global SHAP values on a representative test sample and save both
    a Matplotlib SHAP summary plot and structured JSON for frontend charts.
    """
    plots_dir.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(random_state)
    n_eval = min(sample_size, len(X_test))
    eval_idx = rng.choice(len(X_test), size=n_eval, replace=False)
    X_eval = X_test[eval_idx]

    if "Logistic" in model_name:
        bg_idx = rng.choice(len(X_train_background), size=min(200, len(X_train_background)), replace=False)
        explainer = shap.LinearExplainer(model, X_train_background[bg_idx])
        shap_vals = explainer.shap_values(X_eval)
        base_value = float(np.atleast_1d(explainer.expected_value)[0])
    else:
        explainer = shap.TreeExplainer(model)
        shap_vals = explainer.shap_values(X_eval)
        if isinstance(shap_vals, list):
            shap_vals = shap_vals[1]
        elif isinstance(shap_vals, np.ndarray) and shap_vals.ndim == 3:
            shap_vals = shap_vals[:, :, 1]
        expected = explainer.expected_value
        if isinstance(expected, (list, np.ndarray)):
            base_value = float(np.atleast_1d(expected)[-1])
        else:
            base_value = float(expected)

    shap_vals = np.asarray(shap_vals, dtype=float)
    mean_abs = np.mean(np.abs(shap_vals), axis=0)
    mean_signed = np.mean(shap_vals, axis=0)

    order = np.argsort(mean_abs)[::-1]
    global_importance = []
    for i in order:
        global_importance.append(
            {
                "feature": feature_names[i],
                "mean_abs_shap": round(float(mean_abs[i]), 5),
                "mean_shap": round(float(mean_signed[i]), 5),
                "direction_tendency": "increases_risk" if mean_signed[i] >= 0 else "decreases_risk",
            }
        )

    # Save Matplotlib SHAP summary beeswarm plot
    plt.figure(figsize=(9, 5.5))
    shap.summary_plot(
        shap_vals,
        X_eval,
        feature_names=feature_names,
        max_display=14,
        show=False,
    )
    plt.title(f"SHAP Global Feature Impact ({model_name})", fontsize=12, fontweight="bold")
    plt.tight_layout()
    plt.savefig(plots_dir / "shap_summary.png", dpi=160, bbox_inches="tight")
    plt.close()

    return {
        "model_name": model_name,
        "explainer_type": "LinearExplainer" if "Logistic" in model_name else "TreeExplainer",
        "sample_size": int(n_eval),
        "base_value": round(base_value, 5),
        "note": (
            "SHAP values represent model-based feature contributions to predicted log-odds/probability "
            "and must not be interpreted as standalone proof of fraud."
        ),
        "global_importance": global_importance,
    }
