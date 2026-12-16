# FraudShield Datasets

This directory supports training the FraudShield machine learning pipeline on either:

1. **Public Kaggle Credit Card Fraud Detection Dataset (Optional)**
   - Download `creditcard.csv` from Kaggle: [Credit Card Fraud Detection (ULB)](https://www.kaggle.com/mlg-ulb/creditcardfraud)
   - Place the file at `datasets/creditcard.csv`.
   - `ml/data_loader.py` automatically detects `datasets/creditcard.csv` when present.

2. **Synthetic Demonstration Dataset (Default)**
   - Because large datasets (`creditcard.csv` is ~150 MB) and confidential financial records should not be committed to GitHub, FraudShield ships with a deterministic, clearly labelled **synthetic demonstration dataset generator** in `ml/data_loader.py`.
   - It produces 15,000 realistic payment transactions with severe class imbalance (~1.8% fraud rate), non-linear behavioral risk patterns, and injected missing/duplicate rows to exercise cleaning and imputation pipelines.
   - All model metrics and SHAP explanations reported in the default repository artifacts are genuinely computed from this synthetic demonstration dataset — never fabricated.
