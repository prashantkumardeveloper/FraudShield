"use client";

import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  Search,
  Sparkles,
} from "lucide-react";
import { ShapWaterfallChart } from "@/components/detect/ShapWaterfallChart";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { RiskBadge, StatusBadge } from "@/components/shared/RiskBadge";
import { useToast } from "@/components/shared/Toaster";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fraudApi } from "@/lib/api";
import { formatCurrency, formatDateTime, formatFeatureName, formatPercent } from "@/lib/utils";
import type { PaginatedTransactionsResponse, ShapExplanation, TransactionRecord } from "@/types/fraud";

export default function TransactionsPage() {
  const { toast } = useToast();
  const [query, setQuery] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [riskFilter, setRiskFilter] = React.useState("all");
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [page, setPage] = React.useState(1);

  const [data, setData] = React.useState<PaginatedTransactionsResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [selectedTxn, setSelectedTxn] = React.useState<TransactionRecord | null>(null);
  const [explanation, setExplanation] = React.useState<ShapExplanation | null>(null);
  const [loadingShap, setLoadingShap] = React.useState(false);

  React.useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(query);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const fetchTransactions = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fraudApi.getTransactions({
        q: debouncedQuery || undefined,
        status: statusFilter,
        risk_level: riskFilter,
        merchant_category: categoryFilter,
        page,
        page_size: 10,
      });
      setData(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load transactions.";
      setError(msg);
      toast({ title: "Unable to load transactions", description: msg, variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, statusFilter, riskFilter, categoryFilter, page, toast]);

  React.useEffect(() => {
    void fetchTransactions();
  }, [fetchTransactions]);

  const openTransactionDetail = async (txn: TransactionRecord) => {
    setSelectedTxn(txn);
    setExplanation(null);
    setLoadingShap(true);
    try {
      const shapData = await fraudApi.explainTransaction(txn.transaction_id);
      setExplanation(shapData);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load SHAP explanation.";
      toast({ title: "Explanation error", description: msg, variant: "error" });
    } finally {
      setLoadingShap(false);
    }
  };

  return (
    <DashboardShell
      title="Transaction History"
      description="Search, filter, and inspect scored transactions with on-demand SHAP explanations."
    >
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <CardTitle>Scored Transaction Log</CardTitle>
              <CardDescription>
                {data ? `${data.total.toLocaleString()} matching records` : "Loading records..."}
              </CardDescription>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:flex lg:items-center">
              <div className="relative min-w-[220px]">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search ID, merchant, city..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All Statuses</option>
                <option value="fraud">Flagged Fraud</option>
                <option value="legitimate">Legitimate</option>
              </Select>
              <Select
                value={riskFilter}
                onChange={(e) => {
                  setRiskFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All Risk Tiers</option>
                <option value="High">High Risk</option>
                <option value="Medium">Medium Risk</option>
                <option value="Low">Low Risk</option>
              </Select>
              <Select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All Categories</option>
                <option value="grocery">Grocery</option>
                <option value="retail">Retail</option>
                <option value="restaurant">Restaurant</option>
                <option value="travel">Travel</option>
                <option value="electronics">Electronics</option>
                <option value="digital_goods">Digital Goods</option>
                <option value="gaming">Gaming</option>
                <option value="financial">Financial</option>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : error ? (
            <div className="py-12 text-center">
              <p className="text-sm text-rose-500">{error}</p>
              <Button className="mt-4" variant="outline" onClick={() => void fetchTransactions()}>
                Retry
              </Button>
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="py-14 text-center text-sm text-muted-foreground">
              No transactions match your current search or filters.
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Transaction</TableHead>
                    <TableHead>Merchant & Location</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Probability</TableHead>
                    <TableHead>Risk</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Explain</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((txn) => (
                    <TableRow key={txn.transaction_id}>
                      <TableCell>
                        <p className="font-mono text-xs font-semibold">{txn.transaction_id}</p>
                        <p className="text-xs text-muted-foreground">{formatDateTime(txn.created_at)}</p>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm font-medium">{txn.merchant_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatFeatureName(txn.merchant_category)} • {txn.location}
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
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void openTransactionDetail(txn)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Inspect
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4 text-xs text-muted-foreground">
                <span>
                  Page {data.page} of {data.total_pages} ({data.total} total)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={data.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={data.page >= data.total_pages}
                    onClick={() => setPage((p) => Math.min(data.total_pages, p + 1))}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(selectedTxn)}
        onClose={() => setSelectedTxn(null)}
        title={selectedTxn ? `Transaction ${selectedTxn.transaction_id}` : ""}
        description={
          selectedTxn
            ? `${selectedTxn.merchant_name} • ${selectedTxn.location} • ${formatDateTime(
                selectedTxn.created_at
              )}`
            : ""
        }
        className="max-w-3xl"
      >
        {selectedTxn && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-[11px] uppercase text-muted-foreground">Amount</p>
                <p className="mt-1 font-mono text-lg font-bold">{formatCurrency(selectedTxn.amount)}</p>
              </div>
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-[11px] uppercase text-muted-foreground">Fraud Prob</p>
                <p className="mt-1 font-mono text-lg font-bold">
                  {formatPercent(selectedTxn.fraud_probability)}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-[11px] uppercase text-muted-foreground">Risk Tier</p>
                <div className="mt-1.5">
                  <RiskBadge level={selectedTxn.risk_level} />
                </div>
              </div>
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-[11px] uppercase text-muted-foreground">Decision</p>
                <div className="mt-1.5">
                  <StatusBadge isFraud={selectedTxn.is_fraud} />
                </div>
              </div>
            </div>

            <div>
              <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                <Sparkles className="h-4 w-4 text-primary" />
                Live SHAP Model Explanation
              </h4>
              {loadingShap ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Computing SHAP feature attributions...
                </div>
              ) : explanation ? (
                <ShapWaterfallChart explanation={explanation} />
              ) : null}
            </div>
          </div>
        )}
      </Dialog>
    </DashboardShell>
  );
}
