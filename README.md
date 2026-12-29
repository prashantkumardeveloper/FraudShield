<div align="center">

# FraudShield — Real-Time Transaction Fraud Detection & Explainable AI

**Intelligent financial transaction risk scoring powered by leakage-free SMOTE preprocessing, XGBoost, FastAPI, SHAP Explainable AI, and a modern Next.js SaaS analytics dashboard.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-black?style=for-the-badge&logo=vercel)](https://fraudshield-sooty.vercel.app)
[![API Docs](https://img.shields.io/badge/API%20Docs-Swagger%20UI-85EA2D?style=for-the-badge&logo=swagger&logoColor=black)](https://fraudshield-api-dusky.vercel.app/docs)
![Next.js](https://img.shields.io/badge/Next.js-15%20(App%20Router)-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)
![XGBoost](https://img.shields.io/badge/XGBoost-2.1-EC6B23?style=for-the-badge)
![Scikit-Learn](https://img.shields.io/badge/Scikit--Learn-1.5-F7931E?style=for-the-badge&logo=scikitlearn&logoColor=white)
![SHAP](https://img.shields.io/badge/Explainable_AI-SHAP-6366F1?style=for-the-badge)
![MongoDB](https://img.shields.io/badge/MongoDB-PyMongo-47A248?style=for-the-badge&logo=mongodb&logoColor=white)

</div>

---

## 🚀 Live Demo

**FraudShield is live!**

Experience the deployed application:

[**Visit FraudShield – Live Application**](https://fraudshield-sooty.vercel.app)

- **Frontend:** https://fraudshield-sooty.vercel.app
- **Backend API:** https://fraudshield-api-dusky.vercel.app
- **API Documentation:** https://fraudshield-api-dusky.vercel.app/docs

---

## Overview

**FraudShield** is an end-to-end, production-structured AI/ML and Full-Stack platform engineered to detect suspicious financial transactions in real time while explaining *why* a model assigned a given risk score.

In financial fraud detection, severe class imbalance (~1–2% fraudulent transactions) makes naive accuracy misleading and data leakage fatal. FraudShield implements a **strictly leakage-free ML pipeline** (stratified splitting prior to imputation/scaling, training-only SMOTE oversampling, and PR-AUC model selection) coupled with a **low-latency FastAPI inference service**, **SHAP `TreeExplainer` attributions**, **MongoDB persistence with automatic demo fallback**, and a **Vercel-ready Next.js dashboard**.

---

## Key Features

- **Leakage-Free Imbalanced ML Pipeline**: Stratified train/test splitting, training-only median/mode imputation, `RobustScaler`, and SMOTE resampling applied strictly on training data.
- **Multi-Model Benchmarking**: Trains and evaluates **Logistic Regression**, **Random Forest**, and **XGBoost** using PR-AUC, ROC-AUC, Precision, Recall, F1 Score, and Confusion Matrices.
- **SHAP Explainable AI**: Computes both global feature importance and per-transaction positive/negative SHAP contributions with plain-English risk summaries.
- **Real-Time & Batch Scoring API**: FastAPI REST endpoints (`/api/predict`, `/api/predict/batch`, `/api/explain/{transaction_id}`) with strict Pydantic v2 validation and Swagger UI (`/docs`).
- **Configurable Risk Tiers**: Categorizes transactions into **Low**, **Medium**, and **High** risk using environment-configurable demonstration defaults (`< 35%`, `35–69%`, `>= 70%`).
- **Premium Fintech SaaS UI**: Responsive Next.js App Router dashboard with dark/light theme support, Recharts visualizations, search/filtering/pagination, loading skeletons, and toast notifications.
- **Database Persistence + Zero-Friction Demo Mode**: Uses MongoDB via PyMongo when `MONGODB_URI` is provided, and seamlessly falls back to an in-memory demonstration store if database credentials are unavailable.
- **Vercel-Ready Decoupled Frontend**: Zero hardcoded `localhost` URLs in frontend source code; backend URL is configured solely through `NEXT_PUBLIC_API_URL`.

---

## Application Screenshots

### Fraud Operations Dashboard
![FraudShield Operations Dashboard](docs/images/dashboard-preview.png)

### Live Transaction Detection & SHAP Waterfall
![FraudShield Live Transaction Detection](docs/images/live-detection.png)

### Model Analytics, Confusion Matrix & ROC/PR Curves
![FraudShield Model Analytics](docs/images/model-analytics.png)

---

## System Architecture

![FraudShield System Architecture](docs/images/architecture-diagram.svg)

---

## Machine Learning Workflow

![FraudShield ML Pipeline](docs/images/ml-pipeline-diagram.svg)

### Pipeline Guarantees
1. **Validation & Cleaning**: Removes duplicates (`15` duplicates cleaned from `15,015` raw rows → `15,000` clean rows), validates schema, and enforces domain bounds.
2. **Row-Level Feature Engineering**: Generates `amount_log`, `is_night_txn` (00:00–05:00), `velocity_km_per_min`, `high_amount_ratio_flag`, and `untrusted_cnp_flag`.
3. **Stratified Split Before Fitting**: Splits 80% train (`12,000` rows) / 20% test (`3,000` rows) with stratification (`~1.80%` fraud rate preserved in both splits).
4. **Zero-Leakage Preprocessing**: Fits `SimpleImputer` + `RobustScaler` + `OneHotEncoder` strictly on `X_train`.
5. **Training-Only SMOTE**: Resamples minority fraud class in training set from `216` to `4,124` (`15,908` total training rows). **Test split (`2,946` legitimate / `54` fraud) remains 100% untouched.**
6. **Imbalanced-Aware Selection**: Selects the final classifier using **PR-AUC** (Average Precision) with F1 Score tie-breaker—never accuracy alone.

---

## Model Evaluation Metrics

All metrics below were measured directly on the untouched stratified held-out test set (`3,000` transactions: `2,946` legitimate, `54` fraud) using the **Synthetic Demonstration Dataset**:

| Model | PR-AUC | ROC-AUC | F1 Score | Precision | Recall | Accuracy | Selected |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **XGBoost** | **0.9488** | **0.9987** | **0.8627** | 0.9167 | 0.8148 | 0.9953 | **Yes** |
| **Logistic Regression** | 0.9282 | 0.9975 | 0.7846 | 0.6711 | **0.9444** | 0.9907 | No |
| **Random Forest** | 0.9045 | 0.9968 | 0.8367 | **0.9318** | 0.7593 | 0.9947 | No |

**XGBoost Confusion Matrix (Held-Out Test Set):**
- **True Negatives (Legitimate Cleared):** `2,942`
- **False Positives (False Alarms):** `4`
- **False Negatives (Missed Fraud):** `10`
- **True Positives (Caught Fraud):** `44`

---

## SHAP Explainable AI

FraudShield integrates **SHAP (`TreeExplainer`)** both offline for global feature analysis and online inside the FastAPI prediction service:

- **Global Feature Importance**: Aggregates mean `|SHAP|` across 400 held-out test transactions to highlight the strongest risk drivers (`txn_count_24h`, `device_trust_score`, `merchant_risk_score`, `untrusted_cnp_flag`, `is_night_txn`, `velocity_km_per_min`).
- **Per-Transaction Explanations**: Computes positive (risk-increasing) and negative (risk-mitigating) feature attributions on every `/api/predict` and `/api/explain/{transaction_id}` call.

![SHAP Global Summary Plot](docs/images/shap-summary.png)

> **Important Note on Interpretability:** SHAP explanations describe how input features influenced the machine learning model's predicted probability. They are model-based decision-support signals for analysts and **must not be treated as standalone proof of fraud**.

---

## Dataset Information

- **Default Mode (Included)**: FraudShield ships with a deterministic, clearly labelled **Synthetic Demonstration Credit Card Fraud Dataset** (`15,000` clean records, `~1.80%` fraud rate, `54.61:1` imbalance ratio) generated in `ml/data_loader.py` so the project runs cleanly out of the box without committing large binary datasets to GitHub.
- **Public Kaggle Dataset Support (Optional)**: To train on the public ULB Credit Card Fraud Detection dataset (`creditcard.csv`), download it from Kaggle, place it at `datasets/creditcard.csv` (ignored by `.gitignore`), and run `python -m ml.train`.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 15 (App Router), TypeScript, Tailwind CSS, Shadcn/UI primitives, Recharts, Lucide React |
| **Backend** | Python 3.12, FastAPI, Pydantic v2, Pydantic Settings, Uvicorn |
| **Machine Learning** | Scikit-learn, Imbalanced-learn (SMOTE), XGBoost, SHAP, Pandas, NumPy, Matplotlib, Seaborn, Joblib |
| **Database** | MongoDB with PyMongo (automatic in-memory demo fallback when `MONGODB_URI` is unset) |
| **Testing & Tooling** | Pytest, HTTPX, ESLint, Git, GitHub |

---

## Project Folder Structure

```text
FraudShield/
├── backend/
│   ├── app/
│   │   ├── api/routes.py               # REST API endpoints
│   │   ├── core/config.py              # Environment settings & thresholds
│   │   ├── core/database.py            # PyMongo + demo fallback store
│   │   ├── models/schemas.py           # Pydantic request/response schemas
│   │   ├── services/ml_service.py      # Model inference & SHAP explainer
│   │   ├── services/transaction_service.py
│   │   └── main.py                     # FastAPI app & lifespan loader
│   ├── artifacts/                      # Serialized model, preprocessor, metadata & plots
│   ├── tests/                          # Pytest API integration tests
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/                        # Landing, Dashboard, Detect, Transactions, Analytics, About
│   │   ├── components/                 # Reusable UI, charts, navbar, footer, SHAP views
│   │   ├── config/developer.ts         # Centralized developer branding config
│   │   ├── config/thresholds.ts        # Configurable demonstration risk thresholds
│   │   ├── lib/api.ts                  # Env-configured API client
│   │   └── types/fraud.ts
│   ├── .env.example
│   ├── next.config.ts
│   └── package.json
├── ml/
│   ├── data_loader.py                  # Kaggle loader + synthetic demo dataset generator
│   ├── preprocess.py                   # Cleaning, feature engineering, split, SMOTE
│   ├── evaluate.py                     # Metrics, EDA plots, ROC/PR curves, SHAP summary
│   ├── train.py                        # End-to-end reproducible training script
│   └── requirements.txt
├── datasets/README.md
├── docs/images/                        # Architecture diagrams, screenshots & SHAP plot
├── .env.example
├── .gitignore
├── LICENSE
└── README.md
```

---

## Local Setup & Installation

### 1. Clone the Repository

```bash
git clone https://github.com/prashantkumardeveloper/FraudShield.git
cd FraudShield
```

### 2. Python Virtual Environment & ML Training

```bash
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r ml/requirements.txt -r backend/requirements.txt
```

*(Optional)* Re-run the reproducible ML training pipeline:

```bash
python -m ml.train
```

### 3. Backend Setup (FastAPI)

```bash
cp backend/.env.example backend/.env
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Interactive Swagger API documentation is available at `/docs` and `/redoc`.

### 4. Frontend Setup (Next.js)

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Open the local web application in your browser and navigate to `/dashboard`, `/detect`, `/transactions`, `/analytics`, and `/about`.

---

## Environment Variables

| Variable | Scope | Description | Default / Example |
| :--- | :--- | :--- | :--- |
| `CORS_ORIGINS` | Backend | Comma-separated allowed frontend origins | `http://localhost:3000` |
| `MONGODB_URI` | Backend | Optional MongoDB connection string (falls back to demo mode if empty) | `""` |
| `MONGODB_DB_NAME` | Backend | MongoDB database name | `fraudshield` |
| `RISK_THRESHOLD_MEDIUM` | Backend | Medium risk probability cutoff (demo default) | `0.35` |
| `RISK_THRESHOLD_HIGH` | Backend | High risk probability cutoff (demo default) | `0.70` |
| `NEXT_PUBLIC_API_URL` | Frontend | Base URL of the deployed FastAPI backend | `http://localhost:8000` |
| `NEXT_PUBLIC_RISK_THRESHOLD_MEDIUM` | Frontend | Display threshold for Medium tier | `0.35` |
| `NEXT_PUBLIC_RISK_THRESHOLD_HIGH` | Frontend | Display threshold for High tier | `0.70` |

### Vercel Deployment Readiness

The `frontend/` app is structured for zero-edit Vercel deployment:
1. Deploy `backend/` independently (e.g., Render, Railway, or Fly.io) with `CORS_ORIGINS` set to your Vercel domain.
2. In Vercel, set the Root Directory to `frontend` and configure `NEXT_PUBLIC_API_URL` in **Project Settings → Environment Variables**.

---

## API Documentation

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health, model load state, storage mode, risk thresholds |
| `GET` | `/api/dashboard/stats` | KPI totals, fraud trend series, risk/category breakdowns, suspicious log |
| `GET` | `/api/transactions` | Search, status/risk/category filtering, and pagination |
| `POST` | `/api/predict` | Real-time single transaction scoring + SHAP feature attributions |
| `POST` | `/api/predict/batch` | Batch scoring for up to 100 transactions |
| `GET` | `/api/model/metrics` | Multi-model metrics, confusion matrices, ROC/PR curves, EDA summary |
| `GET` | `/api/model/feature-importance` | Global SHAP feature importance rankings |
| `POST` | `/api/explain/{transaction_id}` | On-demand SHAP explanation for a stored transaction |

### Sample Prediction Request (`POST /api/predict`)

```json
{
  "amount": 1840.5,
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
  "location": "London, UK"
}
```

### Sample Prediction Response

```json
{
  "transaction_id": "TXN-8A41D9C01E",
  "fraud_probability": 0.9984,
  "confidence_score": 0.9984,
  "is_fraud": true,
  "risk_level": "High",
  "model_name": "XGBoost",
  "explanation": {
    "explainer_type": "TreeExplainer",
    "disclaimer": "SHAP values reflect how input features influenced the machine learning model's prediction; they are model-based explanations and not standalone proof of fraud.",
    "top_contributions": [
      {
        "feature": "txn_count_24h",
        "raw_value": 9,
        "shap_value": 2.14,
        "impact": "increases_risk"
      }
    ]
  }
}
```

---

## Testing & Verification

- **Backend Integration Suite**: Run `pytest backend/tests -v` (`7 passed` covering all API endpoints, Pydantic validation, batch scoring, and SHAP explanations).
- **Frontend Lint & Build**: Run `npm run lint` and `npm run build` inside `frontend/`.

---

## Limitations & Future Improvements

- **Limitations**: Default artifacts are trained on a synthetic demonstration dataset (`15,000` samples) for reproducibility without distributing large third-party files; demonstration risk thresholds (`0.35` / `0.70`) should be calibrated to business cost matrices before production use.
- **Future Improvements**: Streaming Kafka ingestion, probability calibration (`CalibratedClassifierCV`), model drift monitoring (PSI/KS alerts), and analyst feedback loops for active retraining.

---

## Developer & Contact Support

- **Developer:** Prashant Kumar
- **Email:** [developer.prashant.kumar@gmail.com](mailto:developer.prashant.kumar@gmail.com)
- **Mobile:** [+91 8102985206](tel:+918102985206)

© 2026 FraudShield. All Rights Reserved. Developed by Prashant Kumar.
