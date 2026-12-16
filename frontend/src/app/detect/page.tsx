"use client";

import * as React from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { ShapWaterfallChart } from "@/components/detect/ShapWaterfallChart";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { RiskBadge, StatusBadge } from "@/components/shared/RiskBadge";
import { useToast } from "@/components/shared/Toaster";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { RISK_THRESHOLDS } from "@/config/thresholds";
import { fraudApi } from "@/lib/api";
import { formatCurrency, formatPercent } from "@/lib/utils";
import type { MerchantCategory, PredictionResponse, TransactionInput } from "@/types/fraud";

const PRESETS: Record<string, { label: string; data: TransactionInput }> = {
  highRisk: {
    label: "High-Risk Fraud Preset",
    data: {
      amount: 2150.0,
      hour_of_day: 2,
      distance_from_home_km: 640.0,
      distance_from_last_txn_km: 480.0,
      time_since_last_txn_mins: 4.5,
      txn_count_24h: 10,
      amount_to_avg_ratio: 6.8,
      merchant_risk_score: 0.84,
      device_trust_score: 0.14,
      card_present: 0,
      international_txn: 1,
      merchant_category: "electronics",
      cardholder_id: "CH-8842",
      merchant_name: "Global Tech Direct",
      location: "London, UK",
    },
  },
  mediumRisk: {
    label: "Medium-Risk Edge Case",
    data: {
      amount: 460.0,
      hour_of_day: 22,
      distance_from_home_km: 95.0,
      distance_from_last_txn_km: 58.0,
      time_since_last_txn_mins: 24.0,
      txn_count_24h: 5,
      amount_to_avg_ratio: 2.9,
      merchant_risk_score: 0.54,
      device_trust_score: 0.45,
      card_present: 0,
      international_txn: 0,
      merchant_category: "travel",
      cardholder_id: "CH-4491",
      merchant_name: "Skyline Bookings",
      location: "Austin, US",
    },
  },
  legitimate: {
    label: "Legitimate Purchase",
    data: {
      amount: 58.4,
      hour_of_day: 15,
      distance_from_home_km: 4.5,
      distance_from_last_txn_km: 2.2,
      time_since_last_txn_mins: 290.0,
      txn_count_24h: 2,
      amount_to_avg_ratio: 0.92,
      merchant_risk_score: 0.14,
      device_trust_score: 0.94,
      card_present: 1,
      international_txn: 0,
      merchant_category: "grocery",
      cardholder_id: "CH-1024",
      merchant_name: "FreshMart Market",
      location: "Seattle, US",
    },
  },
};

const CATEGORIES: MerchantCategory[] = [
  "grocery",
  "retail",
  "restaurant",
  "travel",
  "electronics",
  "digital_goods",
  "gaming",
  "financial",
];

export default function LiveDetectionPage() {
  const { toast } = useToast();
  const [form, setForm] = React.useState<TransactionInput>(PRESETS.highRisk.data);
  const [submitting, setSubmitting] = React.useState(false);
  const [result, setResult] = React.useState<PredictionResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const updateNumber = (key: keyof TransactionInput, raw: string) => {
    const val = Number.parseFloat(raw);
    setForm((prev) => ({ ...prev, [key]: Number.isNaN(val) ? 0 : val }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const prediction = await fraudApi.predictTransaction(form);
      setResult(prediction);
      toast({
        title: `Scored as ${prediction.risk_level} Risk`,
        description: `Fraud probability: ${formatPercent(prediction.fraud_probability)}`,
        variant: prediction.is_fraud ? "error" : "success",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Prediction request failed.";
      setError(msg);
      toast({ title: "Prediction failed", description: msg, variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardShell
      title="Live Transaction Fraud Detection"
      description="Submit transaction telemetry to score fraud risk in real time and inspect SHAP feature contributions."
    >
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">Quick Scenarios:</span>
        {Object.entries(PRESETS).map(([key, preset]) => (
          <Button
            key={key}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setForm(preset.data)}
          >
            {preset.label}
          </Button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              Transaction Feature Input
            </CardTitle>
            <CardDescription>
              All fields are validated via Pydantic before ML preprocessing and SHAP inference.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="amount">Amount (USD)</Label>
                  <Input
                    id="amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max="1000000"
                    value={form.amount}
                    onChange={(e) => updateNumber("amount", e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="merchant_category">Merchant Category</Label>
                  <Select
                    id="merchant_category"
                    value={form.merchant_category}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, merchant_category: e.target.value as MerchantCategory }))
                    }
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c.replace("_", " ").toUpperCase()}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="hour_of_day">Hour of Day (0–23)</Label>
                  <Input
                    id="hour_of_day"
                    type="number"
                    min="0"
                    max="23"
                    value={form.hour_of_day}
                    onChange={(e) => updateNumber("hour_of_day", e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="txn_count_24h">24h Transaction Count</Label>
                  <Input
                    id="txn_count_24h"
                    type="number"
                    min="1"
                    max="500"
                    value={form.txn_count_24h}
                    onChange={(e) => updateNumber("txn_count_24h", e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="distance_from_home_km">Distance From Home (km)</Label>
                  <Input
                    id="distance_from_home_km"
                    type="number"
                    step="0.1"
                    min="0"
                    value={form.distance_from_home_km}
                    onChange={(e) => updateNumber("distance_from_home_km", e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="distance_from_last_txn_km">Distance From Last Txn (km)</Label>
                  <Input
                    id="distance_from_last_txn_km"
                    type="number"
                    step="0.1"
                    min="0"
                    value={form.distance_from_last_txn_km}
                    onChange={(e) => updateNumber("distance_from_last_txn_km", e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="time_since_last_txn_mins">Mins Since Last Txn</Label>
                  <Input
                    id="time_since_last_txn_mins"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={form.time_since_last_txn_mins}
                    onChange={(e) => updateNumber("time_since_last_txn_mins", e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="amount_to_avg_ratio">Amount-to-Avg Ratio</Label>
                  <Input
                    id="amount_to_avg_ratio"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={form.amount_to_avg_ratio}
                    onChange={(e) => updateNumber("amount_to_avg_ratio", e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="merchant_risk_score">Merchant Risk Score (0–1)</Label>
                  <Input
                    id="merchant_risk_score"
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    value={form.merchant_risk_score}
                    onChange={(e) => updateNumber("merchant_risk_score", e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="device_trust_score">Device Trust Score (0–1)</Label>
                  <Input
                    id="device_trust_score"
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    value={form.device_trust_score}
                    onChange={(e) => updateNumber("device_trust_score", e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="card_present">Card Present</Label>
                  <Select
                    id="card_present"
                    value={String(form.card_present)}
                    onChange={(e) => updateNumber("card_present", e.target.value)}
                  >
                    <option value="0">0 — Card Not Present (Online)</option>
                    <option value="1">1 — Physical Chip / Swipe</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="international_txn">International Txn</Label>
                  <Select
                    id="international_txn"
                    value={String(form.international_txn)}
                    onChange={(e) => updateNumber("international_txn", e.target.value)}
                  >
                    <option value="1">1 — Cross-Border</option>
                    <option value="0">0 — Domestic</option>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="merchant_name">Merchant Name</Label>
                  <Input
                    id="merchant_name"
                    value={form.merchant_name ?? ""}
                    onChange={(e) => setForm((p) => ({ ...p, merchant_name: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="location">Location</Label>
                  <Input
                    id="location"
                    value={form.location ?? ""}
                    onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                  />
                </div>
              </div>

              <Button type="submit" className="w-full" size="lg" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Scoring Transaction...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Analyze Transaction & Explain
                  </>
                )}
              </Button>

              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {RISK_THRESHOLDS.disclaimer}
              </p>
            </form>
          </CardContent>
        </Card>

        {/* Prediction & SHAP Result */}
        <div className="space-y-6 lg:col-span-7">
          {error && (
            <Card className="border-rose-500/40">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-rose-500">
                  <AlertTriangle className="h-5 w-5" />
                  Scoring Error
                </CardTitle>
                <CardDescription>{error}</CardDescription>
              </CardHeader>
            </Card>
          )}

          {!result && !error && (
            <Card className="flex min-h-[420px] flex-col items-center justify-center border-dashed p-8 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Sparkles className="h-7 w-7" />
              </div>
              <h3 className="text-lg font-semibold">Ready for Real-Time Scoring</h3>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Select a quick scenario or adjust transaction parameters on the left, then click{" "}
                <span className="font-medium text-foreground">Analyze Transaction & Explain</span> to
                view probability, risk tier, and SHAP feature attributions.
              </p>
            </Card>
          )}

          {result && (
            <>
              <Card
                className={
                  result.is_fraud
                    ? "border-rose-500/40 bg-gradient-to-br from-card to-rose-500/5"
                    : "border-emerald-500/30 bg-gradient-to-br from-card to-emerald-500/5"
                }
              >
                <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                        result.is_fraud
                          ? "bg-rose-500/15 text-rose-500"
                          : "bg-emerald-500/15 text-emerald-500"
                      }`}
                    >
                      {result.is_fraud ? (
                        <ShieldAlert className="h-6 w-6" />
                      ) : (
                        <CheckCircle2 className="h-6 w-6" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-lg">
                          {result.is_fraud ? "Suspicious Transaction Flagged" : "Transaction Appears Legitimate"}
                        </CardTitle>
                      </div>
                      <CardDescription className="mt-1 font-mono text-xs">
                        {result.transaction_id} • {formatCurrency(result.transaction.amount)} • Model:{" "}
                        {result.model_name}
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <RiskBadge level={result.risk_level} />
                    <StatusBadge isFraud={result.is_fraud} />
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="rounded-xl border border-border bg-background/70 p-3.5">
                      <p className="text-xs text-muted-foreground">Fraud Probability</p>
                      <p className="mt-1 font-mono text-2xl font-bold">
                        {formatPercent(result.fraud_probability)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-background/70 p-3.5">
                      <p className="text-xs text-muted-foreground">Model Confidence</p>
                      <p className="mt-1 font-mono text-2xl font-bold">
                        {formatPercent(result.confidence_score)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-background/70 p-3.5">
                      <p className="text-xs text-muted-foreground">Configured Cutoffs</p>
                      <p className="mt-1 font-mono text-xs font-semibold">
                        Med ≥ {Math.round(result.thresholds_used.medium * 100)}% • High ≥{" "}
                        {Math.round(result.thresholds_used.high * 100)}%
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>0% (Low Risk)</span>
                      <span>
                        Medium ({Math.round(result.thresholds_used.medium * 100)}%) / High (
                        {Math.round(result.thresholds_used.high * 100)}%)
                      </span>
                      <span>100%</span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          result.risk_level === "High"
                            ? "bg-rose-500"
                            : result.risk_level === "Medium"
                            ? "bg-amber-500"
                            : "bg-emerald-500"
                        }`}
                        style={{ width: `${Math.max(result.fraud_probability * 100, 3)}%` }}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle>SHAP Feature Contribution Explanation</CardTitle>
                      <CardDescription>
                        Positive bars (red) push the model toward fraud; negative bars (green) reduce predicted risk.
                      </CardDescription>
                    </div>
                    <Badge variant="outline">{result.explanation.explainer_type}</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <ShapWaterfallChart explanation={result.explanation} />
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
