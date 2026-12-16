"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Info } from "lucide-react";
import { formatFeatureName } from "@/lib/utils";
import type { FeatureContribution, ShapExplanation } from "@/types/fraud";

interface ShapChartProps {
  explanation: ShapExplanation;
}

export function ShapWaterfallChart({ explanation }: ShapChartProps) {
  const chartData = explanation.top_contributions.map((item: FeatureContribution) => ({
    name: formatFeatureName(item.feature),
    shap: Number(item.shap_value.toFixed(4)),
    raw: item.raw_value,
    impact: item.impact,
    human: item.human_explanation,
  }));

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs leading-relaxed text-muted-foreground">
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div>
            <p className="font-medium text-foreground">{explanation.summary_text}</p>
            <p className="mt-1">{explanation.disclaimer}</p>
          </div>
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 6, right: 24, left: 20, bottom: 6 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
            <XAxis
              type="number"
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
              axisLine={{ stroke: "hsl(var(--border))" }}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={165}
              tick={{ fill: "hsl(var(--foreground))", fontSize: 11 }}
              axisLine={{ stroke: "hsl(var(--border))" }}
            />
            <ReferenceLine x={0} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" />
            <Tooltip
              contentStyle={{
                backgroundColor: "hsl(var(--card))",
                borderColor: "hsl(var(--border))",
                borderRadius: "0.75rem",
                fontSize: "12px",
              }}
              formatter={(value: number) => [
                `${value >= 0 ? "+" : ""}${value.toFixed(4)}`,
                "SHAP Contribution",
              ]}
            />
            <Bar dataKey="shap" radius={[4, 4, 4, 4]}>
              {chartData.map((entry, idx) => (
                <Cell
                  key={`cell-${idx}`}
                  fill={entry.shap >= 0 ? "#f43f5e" : "#10b981"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {explanation.top_contributions.slice(0, 6).map((c) => (
          <div
            key={c.feature}
            className="flex items-start justify-between gap-3 rounded-lg border border-border bg-background/60 p-3 text-xs"
          >
            <div className="min-w-0">
              <p className="font-semibold text-foreground">{formatFeatureName(c.feature)}</p>
              <p className="mt-0.5 text-muted-foreground">{c.human_explanation}</p>
            </div>
            <span
              className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${
                c.shap_value >= 0
                  ? "bg-rose-500/15 text-rose-500"
                  : "bg-emerald-500/15 text-emerald-500"
              }`}
            >
              {c.shap_value >= 0 ? `+${c.shap_value.toFixed(3)}` : c.shap_value.toFixed(3)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
