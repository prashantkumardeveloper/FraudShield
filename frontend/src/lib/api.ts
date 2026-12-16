import type {
  DashboardStatsResponse,
  FeatureImportanceResponse,
  HealthResponse,
  ModelMetricsResponse,
  PaginatedTransactionsResponse,
  PredictionResponse,
  ShapExplanation,
  TransactionInput,
} from "@/types/fraud";

const getApiBaseUrl = (): string => {
  const configured = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");
  if (!configured) {
    throw new Error(
      "NEXT_PUBLIC_API_URL is not configured. Set it in your environment variables to connect to the FraudShield FastAPI backend."
    );
  }
  return configured;
};

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errBody = await response.json();
      if (typeof errBody?.detail === "string") {
        message = errBody.detail;
      } else if (Array.isArray(errBody?.detail)) {
        message = errBody.detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join("; ");
      }
    } catch {
      // keep default error message
    }
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

export const fraudApi = {
  getHealth: () => apiRequest<HealthResponse>("/api/health"),

  getDashboardStats: () => apiRequest<DashboardStatsResponse>("/api/dashboard/stats"),

  getTransactions: (params: {
    q?: string;
    status?: string;
    risk_level?: string;
    merchant_category?: string;
    page?: number;
    page_size?: number;
  }) => {
    const search = new URLSearchParams();
    if (params.q) search.set("q", params.q);
    if (params.status && params.status !== "all") search.set("status", params.status);
    if (params.risk_level && params.risk_level !== "all") search.set("risk_level", params.risk_level);
    if (params.merchant_category && params.merchant_category !== "all") {
      search.set("merchant_category", params.merchant_category);
    }
    search.set("page", String(params.page ?? 1));
    search.set("page_size", String(params.page_size ?? 10));
    return apiRequest<PaginatedTransactionsResponse>(`/api/transactions?${search.toString()}`);
  },

  predictTransaction: (payload: TransactionInput) =>
    apiRequest<PredictionResponse>("/api/predict", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getModelMetrics: () => apiRequest<ModelMetricsResponse>("/api/model/metrics"),

  getFeatureImportance: () => apiRequest<FeatureImportanceResponse>("/api/model/feature-importance"),

  explainTransaction: (transactionId: string) =>
    apiRequest<ShapExplanation>(`/api/explain/${encodeURIComponent(transactionId)}`, {
      method: "POST",
    }),
};
