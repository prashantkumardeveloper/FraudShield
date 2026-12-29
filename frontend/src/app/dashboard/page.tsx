"use client";

import * as React from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  AlertOctagon,
  ArrowUpRight,
  CheckCircle2,
  Database,
  DollarSign,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { RiskBadge, StatusBadge } from "@/components/shared/RiskBadge";
import { useToast } from "@/components/shared/Toaster";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fraudApi } from "@/lib/api";
import { formatCurrency, formatDateTime, formatFeatureName, formatPercent } from "@/lib/utils";
import type { DashboardStatsResponse } from "@/types/fraud";

const RISK_COLORS: Record<string, string> = {
  Low: "#10b981",
  Medium: "#f59e0b",
  High: "#f43f5e",
};

export default function DashboardPage() {
  const { toast } = useToast();
  const [stats, setStats] = React.useState<DashboardStatsResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadStats = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fraudApi.getDashboardStats();
      setStats(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load dashboard metrics.";
      setError(msg);
      toast({ title: "Dashboard sync failed", description: msg, variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  React.useEffect(() => {
    void loadStats();
  }, [loadStats]);

  return (
    <DashboardShell
      title="Fraud Operations Dashboard"
      description="Real-time transaction monitoring, risk distribution, and suspicious activity telemetry."
      actions={
        <>
          <Button variant="outline" size="sm" onClick={() => void loadStats()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Link href="/detect">
            <Button size="sm">
              <Activity className="h-4 w-4" />
              Score Transaction
            </Button>
          </Link>
        </>
      }
    >
      {error && !stats ? (
        <Card className="border-rose-500/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-rose-500">
              <AlertOctagon className="h-5 w-5" />
              Unable to connect to FraudShield API
            </CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => void loadStats()}>Retry Connection</Button>
          </CardContent>
        </Card>
      ) : loading && !stats ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-32 w-full" />
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <Skeleton className="h-80 lg:col-span-2" />
            <Skeleton className="h-80" />
          </div>
        </div>
      ) : stats ? (
        <div className="space-y-6">
          {/* System Status Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/60 px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default">Model: {stats.selected_model}</Badge>
              <Badge variant="outline">{stats.dataset_label}</Badge>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Database className="h-3.5 w-3.5 text-primary" />
              Storage Mode:{" "}
              <span className="font-mono font-semibold text-foreground">
                {stats.storage_mode === "mongodb" ? "MongoDB" : "Demo Fallback Store"}
              </span>
            </div>
          </div>

          {/* 5 KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <KpiCard
              title="Total Transactions"
              value={stats.total_transactions.toLocaleString()}
              subtitle="Scored events"
              icon={TrendingUp}
            />
            <KpiCard
              title="Fraudulent"
              value={stats.fraudulent_transactions.toLocaleString()}
              subtitle="Flagged by model"
              icon={ShieldAlert}
              accent="text-rose-500"
            />
            <KpiCard
              title="Legitimate"
              value={stats.legitimate_transactions.toLocaleString()}
              subtitle="Cleared events"
              icon={CheckCircle2}
              accent="text-emerald-500"
            />
            <KpiCard
              title="Fraud Detection Rate"
              value={`${stats.fraud_detection_rate.toFixed(2)}%`}
              subtitle={`${stats.high_risk_count} High-Risk alerts`}
              icon={Activity}
              accent="text-amber-500"
            />
            <KpiCard
              title="Avg Transaction"
              value={formatCurrency(stats.average_transaction_amount)}
              subtitle="Across scored log"
              icon={DollarSign}
            />
          </div>

          {/* Charts */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Transaction & Fraud Trend</CardTitle>
                <CardDescription>Daily legitimate vs. flagged fraudulent volume</CardDescription>
              </CardHeader>
              <CardContent>
                {stats.fraud_trend.length === 0 ? (
                  <p className="py-12 text-center text-sm text-muted-foreground">
                    No trend history available yet.
                  </p>
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={stats.fraud_trend} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                        <defs>
                          <linearGradient id="legitFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="fraudFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.45} />
                            <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis
                          dataKey="date"
                          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                        />
                        <YAxis
                          allowDecimals={false}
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
                        <Area
                          type="monotone"
                          dataKey="legitimate"
                          name="Legitimate"
                          stroke="#0ea5e9"
                          fill="url(#legitFill)"
                          strokeWidth={2}
                        />
                        <Area
                          type="monotone"
                          dataKey="fraudulent"
                          name="Flagged Fraud"
                          stroke="#f43f5e"
                          fill="url(#fraudFill)"
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Risk Tier Distribution</CardTitle>
                <CardDescription>Breakdown across Low, Medium, and High risk</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.risk_distribution} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis
                        dataKey="level"
                        tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                      />
                      <YAxis
                        allowDecimals={false}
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
                      <Bar dataKey="count" name="Transactions" radius={[6, 6, 0, 0]}>
                        {stats.risk_distribution.map((entry) => (
                          <Cell key={entry.level} fill={RISK_COLORS[entry.level] ?? "#6366f1"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Category Distribution + Recent Suspicious */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>Volume by Merchant Category</CardTitle>
                <CardDescription>Total vs. flagged transactions per vertical</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {stats.category_distribution.map((cat) => {
                    const pct = stats.total_transactions > 0
                      ? Math.round((cat.total / stats.total_transactions) * 100)
                      : 0;
                    return (
                      <div key={cat.category} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium">{formatFeatureName(cat.category)}</span>
                          <span className="font-mono text-muted-foreground">
                            {cat.total} ({cat.fraud} fraud)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${Math.max(pct, 6)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <Card className="min-w-0 lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Recent Suspicious Transactions</CardTitle>
                  <CardDescription>Highest-probability alerts requiring analyst attention</CardDescription>
                </div>
                <Link href="/transactions">
                  <Button variant="ghost" size="sm">
                    View All
                    <ArrowUpRight className="h-4 w-4" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                {stats.recent_suspicious_transactions.length === 0 ? (
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    No suspicious transactions detected yet.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>ID</TableHead>
                        <TableHead>Merchant</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Probability</TableHead>
                        <TableHead>Risk</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {stats.recent_suspicious_transactions.map((txn) => (
                        <TableRow key={txn.transaction_id}>
                          <TableCell className="font-mono text-xs">{txn.transaction_id}</TableCell>
                          <TableCell>
                            <p className="text-sm font-medium">{txn.merchant_name}</p>
                            <p className="text-xs text-muted-foreground">
                              {formatFeatureName(txn.merchant_category)} • {formatDateTime(txn.created_at)}
                            </p>
                          </TableCell>
                          <TableCell className="font-mono font-semibold">
                            {formatCurrency(txn.amount)}
                          </TableCell>
                          <TableCell className="font-mono text-xs font-semibold">
                            {formatPercent(txn.fraud_probability)}
                          </TableCell>
                          <TableCell>
                            <RiskBadge level={txn.risk_level} />
                          </TableCell>
                          <TableCell>
                            <StatusBadge isFraud={txn.is_fraud} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}
    </DashboardShell>
  );
}

function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = "text-primary",
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardDescription className="text-xs font-medium">{title}</CardDescription>
        <Icon className={`h-4 w-4 ${accent}`} />
      </CardHeader>
      <CardContent>
        <p className="font-mono text-2xl font-bold tracking-tight">{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
      </CardContent>
    </Card>
  );
}
