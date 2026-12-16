export type MerchantCategory =
  | "grocery"
  | "retail"
  | "restaurant"
  | "travel"
  | "electronics"
  | "digital_goods"
  | "gaming"
  | "financial";

export type RiskLevel = "Low" | "Medium" | "High";

export interface TransactionInput {
  amount: number;
  hour_of_day: number;
  distance_from_home_km: number;
  distance_from_last_txn_km: number;
  time_since_last_txn_mins: number;
  txn_count_24h: number;
  amount_to_avg_ratio: number;
  merchant_risk_score: number;
  device_trust_score: number;
  card_present: number;
  international_txn: number;
  merchant_category: MerchantCategory;
  cardholder_id?: string;
  merchant_name?: string;
  location?: string;
}

export interface FeatureContribution {
  feature: string;
  raw_value: string | number;
  shap_value: number;
  abs_shap: number;
  impact: "increases_risk" | "decreases_risk";
  human_explanation: string;
}

export interface ShapExplanation {
  transaction_id: string;
  model_name: string;
  explainer_type: string;
  base_value: number;
  predicted_probability: number;
  disclaimer: string;
  summary_text: string;
  top_contributions: FeatureContribution[];
}

export interface RiskThresholds {
  medium: number;
  high: number;
  decision_boundary: number;
  note: string;
}

export interface PredictionResponse {
  transaction_id: string;
  created_at: string;
  fraud_probability: number;
  confidence_score: number;
  is_fraud: boolean;
  risk_level: RiskLevel;
  model_name: string;
  thresholds_used: RiskThresholds;
  transaction: TransactionInput;
  explanation: ShapExplanation;
}

export interface TransactionRecord {
  transaction_id: string;
  created_at: string;
  amount: number;
  merchant_category: string;
  merchant_name: string;
  cardholder_id: string;
  location: string;
  fraud_probability: number;
  confidence_score: number;
  is_fraud: boolean;
  risk_level: RiskLevel;
  model_name: string;
  features: Record<string, unknown>;
  top_contributions: FeatureContribution[];
}

export interface PaginatedTransactionsResponse {
  items: TransactionRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface DashboardStatsResponse {
  total_transactions: number;
  fraudulent_transactions: number;
  legitimate_transactions: number;
  fraud_detection_rate: number;
  average_transaction_amount: number;
  high_risk_count: number;
  storage_mode: "mongodb" | "demo_fallback";
  dataset_label: string;
  selected_model: string;
  fraud_trend: Array<{
    date: string;
    fraudulent: number;
    legitimate: number;
    total: number;
  }>;
  risk_distribution: Array<{
    level: RiskLevel;
    count: number;
  }>;
  category_distribution: Array<{
    category: string;
    total: number;
    fraud: number;
  }>;
  recent_suspicious_transactions: TransactionRecord[];
}

export interface ModelMetricEntry {
  model_name: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
  roc_auc: number;
  pr_auc: number;
  confusion_matrix: {
    tn: number;
    fp: number;
    fn: number;
    tp: number;
  };
  roc_curve: Array<{ fpr: number; tpr: number }>;
  pr_curve: Array<{ recall: number; precision: number }>;
}

export interface ModelMetricsResponse {
  selected_model: string;
  selection_criterion: string;
  dataset_source: string;
  dataset_label: string;
  trained_at_utc: string;
  cleaning_report: {
    initial_rows: number;
    duplicates_removed: number;
    rows_after_cleaning: number;
    missing_values_detected: Record<string, number>;
  };
  eda_summary: {
    total_records: number;
    fraud_count: number;
    legitimate_count: number;
    fraud_percentage: number;
    imbalance_ratio: number;
    amount_stats: Record<string, number>;
    category_fraud_rates?: Array<{
      category: string;
      transactions: number;
      fraud_count: number;
      fraud_rate: number;
    }>;
  };
  split_summary: {
    train_size_before_smote: number;
    train_legit_before_smote: number;
    train_fraud_before_smote: number;
    train_size_after_smote: number;
    train_legit_after_smote: number;
    train_fraud_after_smote: number;
    test_size: number;
    test_legit: number;
    test_fraud: number;
    smote_applied_to_test: boolean;
  };
  models: ModelMetricEntry[];
}

export interface FeatureImportanceResponse {
  model_name: string;
  explainer_type: string;
  sample_size: number;
  base_value: number;
  note: string;
  global_importance: Array<{
    feature: string;
    mean_abs_shap: number;
    mean_shap: number;
    direction_tendency: "increases_risk" | "decreases_risk";
  }>;
}

export interface HealthResponse {
  status: "healthy" | "degraded";
  model_loaded: boolean;
  selected_model: string;
  storage_mode: "mongodb" | "demo_fallback";
  risk_thresholds: RiskThresholds;
  version: string;
}
