"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertCircle, Award, Layers, Sparkles } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useToast } from "@/components/shared/Toaster";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fraudApi } from "@/lib/api";
import { formatFeatureName } from "@/lib/utils";
import type { FeatureImportanceResponse, ModelMetricEntry, ModelMetricsResponse } from "@/types/fraud";

const MODEL_COLORS = ["#6366f1", "#0ea5e9", "#10b981"];

export default function ModelAnalyticsPage() {
  const { toast } = useToast();
  const [metrics, setMetrics] = React.useState<ModelMetricsResponse | null>(null);
  const [importance, setImportance] = React.useState<FeatureImportanceResponse | null>(null);
  const [selectedCmModel, setSelectedCmModel] = React.useState<string>("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [m, imp] = await Promise.all([
          fraudApi.getModelMetrics(),
          fraudApi.getFeatureImportance(),
        ]);
        if (!active) return;
        setMetrics(m);
        setImportance(imp);
        setSelectedCmModel(m.selected_model);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load model analytics.";
        if (active) {
          setError(msg);
          toast({ title: "Analytics error", description: msg, variant: "error" });
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [toast]);

  const activeModelEntry: ModelMetricEntry | undefined = React.useMemo(() => {
    if (!metrics) return undefined;
    return metrics.models.find((m) => m.model_name === selectedCmModel) ?? metrics.models[0];
  }, [metrics, selectedCmModel]);

  const comparisonBarData = React.useMemo(() => {
    if (!metrics) return [];
    const keys: Array<{ key: keyof ModelMetricEntry; label: string }> = [
      { key: "precision", label: "Precision" },
      { key: "recall", label: "Recall" },
      { key: "f1_score", label: "F1 Score" },
      { key: "roc_auc", label: "ROC-AUC" },
      { key: "pr_auc", label: "PR-AUC" },
    ];
    return keys.map(({ key, label }) => {
      const row: Record<string, string | number> = { metric: label };
      for (const m of metrics.models) {
        row[m.model_name] = Number((m[key] as number).toFixed(4));
      }
      return row;
    });
  }, [metrics]);

  return (
    <DashboardShell
      title="Model Analytics & SHAP Explainability"
      description="Multi-model benchmarking on stratified held-out test data, SMOTE imbalance handling, ROC/PR curves, and global SHAP importance."
    >
      {loading ? (
        <div className="space-y-6">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-80 w-full" />
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-80" />
            <Skeleton className="h-80" />
          </div>
        </div>
      ) : error || !metrics || !importance ? (
        <Card className="border-rose-500/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-rose-500">
              <AlertCircle className="h-5 w-5" />
              Model Metrics Unavailable
            </CardTitle>
            <CardDescription>{error ?? "Artifacts could not be loaded."}</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Pipeline & Split Summary */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <Award className="h-4 w-4 text-primary" />
                  Selected Production Model
                </CardDescription>
                <CardTitle className="text-xl">{metrics.selected_model}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Chosen via <span className="font-medium text-foreground">{metrics.selection_criterion}</span> on{" "}
                <span className="font-medium text-foreground">{metrics.dataset_label}</span>.
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <Layers className="h-4 w-4 text-primary" />
                  Class Imbalance & SMOTE
                </CardDescription>
                <CardTitle className="font-mono text-xl">
                  {metrics.eda_summary.fraud_percentage.toFixed(2)}% Fraud
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Train fraud count resampled from{" "}
                <span className="font-mono font-semibold text-foreground">
                  {metrics.split_summary.train_fraud_before_smote}
                </span>{" "}
                to{" "}
                <span className="font-mono font-semibold text-foreground">
                  {metrics.split_summary.train_fraud_after_smote}
                </span>
                . SMOTE applied to test:{" "}
                <span className="font-mono font-semibold text-emerald-500">
                  {String(metrics.split_summary.smote_applied_to_test)}
                </span>
                .
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <Sparkles className="h-4 w-4 text-primary" />
                  Data Cleaning Summary
                </CardDescription>
                <CardTitle className="font-mono text-xl">
                  {metrics.cleaning_report.rows_after_cleaning.toLocaleString()} Clean Rows
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Removed {metrics.cleaning_report.duplicates_removed} duplicates; imputed missing values inside training-fitted pipelines to prevent leakage.
              </CardContent>
            </Card>
          </div>

          {/* Model Comparison Table */}
          <Card>
            <CardHeader>
              <CardTitle>Model Evaluation Comparison</CardTitle>
              <CardDescription>
                Accuracy alone can mislead on imbalanced fraud data; FraudShield prioritizes PR-AUC, Recall, Precision, and F1 Score.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Model</TableHead>
                    <TableHead>PR-AUC</TableHead>
                    <TableHead>ROC-AUC</TableHead>
                    <TableHead>F1 Score</TableHead>
                    <TableHead>Precision</TableHead>
                    <TableHead>Recall</TableHead>
                    <TableHead>Accuracy</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {metrics.models.map((m) => {
                    const isWinner = m.model_name === metrics.selected_model;
                    return (
                      <TableRow key={m.model_name}>
                        <TableCell className="font-semibold">
                          <div className="flex items-center gap-2">
                            {m.model_name}
                            {isWinner && <Badge variant="success">Selected</Badge>}
                          </div>
                        </TableCell>
                        <TableCell className="font-mono font-bold text-primary">
                          {m.pr_auc.toFixed(4)}
                        </TableCell>
                        <TableCell className="font-mono">{m.roc_auc.toFixed(4)}</TableCell>
                        <TableCell className="font-mono">{m.f1_score.toFixed(4)}</TableCell>
                        <TableCell className="font-mono">{m.precision.toFixed(4)}</TableCell>
                        <TableCell className="font-mono">{m.recall.toFixed(4)}</TableCell>
                        <TableCell className="font-mono text-muted-foreground">
                          {m.accuracy.toFixed(4)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Grouped Metric Bar Chart + Confusion Matrix */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>Metric Comparison Across Classifiers</CardTitle>
                <CardDescription>Evaluated on held-out stratified test split ({metrics.split_summary.test_size.toLocaleString()} rows)</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={comparisonBarData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="metric" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                      <YAxis domain={[0, 1]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          borderColor: "hsl(var(--border))",
                          borderRadius: "0.75rem",
                          fontSize: "12px",
                        }}
                      />
                      <Legend />
                      {metrics.models.map((m, idx) => (
                        <Bar
                          key={m.model_name}
                          dataKey={m.model_name}
                          fill={MODEL_COLORS[idx % MODEL_COLORS.length]}
                          radius={[4, 4, 0, 0]}
                        />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>Confusion Matrix</CardTitle>
                    <CardDescription>Test-set classification breakdown</CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {metrics.models.map((m) => (
                      <button
                        key={m.model_name}
                        onClick={() => setSelectedCmModel(m.model_name)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                          selectedCmModel === m.model_name
                            ? "bg-primary text-primary-foreground"
                            : "bg-secondary text-secondary-foreground hover:bg-accent"
                        }`}
                      >
                        {m.model_name.split(" ")[0]}
                      </button>
                    ))}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {activeModelEntry && (
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
                      <p className="text-xs text-muted-foreground">True Negative (Legit)</p>
                      <p className="mt-1 font-mono text-2xl font-bold text-emerald-500">
                        {activeModelEntry.confusion_matrix.tn.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-center">
                      <p className="text-xs text-muted-foreground">False Positive (False Alarm)</p>
                      <p className="mt-1 font-mono text-2xl font-bold text-amber-500">
                        {activeModelEntry.confusion_matrix.fp.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-center">
                      <p className="text-xs text-muted-foreground">False Negative (Missed Fraud)</p>
                      <p className="mt-1 font-mono text-2xl font-bold text-rose-500">
                        {activeModelEntry.confusion_matrix.fn.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-xl border border-primary/30 bg-primary/10 p-4 text-center">
                      <p className="text-xs text-muted-foreground">True Positive (Caught Fraud)</p>
                      <p className="mt-1 font-mono text-2xl font-bold text-primary">
                        {activeModelEntry.confusion_matrix.tp.toLocaleString()}
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* ROC & Precision-Recall Curves for Selected Model */}
          {activeModelEntry && (
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>ROC Curve — {activeModelEntry.model_name}</CardTitle>
                  <CardDescription>ROC-AUC: {activeModelEntry.roc_auc.toFixed(4)}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={activeModelEntry.roc_curve}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis
                          dataKey="fpr"
                          type="number"
                          domain={[0, 1]}
                          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                        />
                        <YAxis
                          domain={[0, 1]}
                          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "hsl(var(--card))",
                            borderColor: "hsl(var(--border))",
                            borderRadius: "0.75rem",
                            fontSize: "12px",
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="tpr"
                          name="True Positive Rate"
                          stroke="#6366f1"
                          strokeWidth={2.5}
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Precision-Recall Curve — {activeModelEntry.model_name}</CardTitle>
                  <CardDescription>PR-AUC: {activeModelEntry.pr_auc.toFixed(4)}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={activeModelEntry.pr_curve}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis
                          dataKey="recall"
                          type="number"
                          domain={[0, 1]}
                          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                        />
                        <YAxis
                          domain={[0, 1]}
                          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "hsl(var(--card))",
                            borderColor: "hsl(var(--border))",
                            borderRadius: "0.75rem",
                            fontSize: "12px",
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="precision"
                          name="Precision"
                          stroke="#10b981"
                          strokeWidth={2.5}
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Global SHAP Feature Importance */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Global SHAP Feature Importance ({importance.model_name})</CardTitle>
                  <CardDescription>
                    Mean |SHAP| magnitude across {importance.sample_size} held-out test samples ({importance.explainer_type})
                  </CardDescription>
                </div>
                <Badge variant="outline">Explainable AI</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                {importance.note}
              </p>
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={importance.global_importance.slice(0, 12).map((item) => ({
                      feature: formatFeatureName(item.feature),
                      importance: item.mean_abs_shap,
                      tendency: item.direction_tendency,
                    }))}
                    layout="vertical"
                    margin={{ top: 6, right: 24, left: 30, bottom: 6 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                    <XAxis type="number" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="feature"
                      width={185}
                      tick={{ fill: "hsl(var(--foreground))", fontSize: 11 }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        borderColor: "hsl(var(--border))",
                        borderRadius: "0.75rem",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="importance" name="Mean |SHAP Value|" radius={[0, 5, 5, 0]}>
                      {importance.global_importance.slice(0, 12).map((entry) => (
                        <Cell
                          key={entry.feature}
                          fill={entry.direction_tendency === "increases_risk" ? "#6366f1" : "#0ea5e9"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}
