import { BookOpen, Cpu, ShieldCheck, Sliders } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { DeveloperCard } from "@/components/shared/DeveloperCard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DEVELOPER_CONFIG } from "@/config/developer";
import { RISK_THRESHOLDS } from "@/config/thresholds";

export default function AboutPage() {
  return (
    <DashboardShell
      title={`About ${DEVELOPER_CONFIG.projectName} & Support`}
      description={DEVELOPER_CONFIG.projectTagline}
    >
      <div className="space-y-6">
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-primary" />
                System Architecture
              </CardTitle>
              <CardDescription>Decoupled Next.js + FastAPI + ML scoring architecture</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
              <p>
                <strong className="text-foreground">{DEVELOPER_CONFIG.projectName}</strong> is designed as an
                end-to-end financial risk platform. A Next.js App Router frontend communicates with a
                FastAPI scoring engine via environment-configured REST endpoints, allowing independent
                deployment of frontend (e.g., Vercel) and backend ML services.
              </p>
              <p>
                Transaction records and inference logs are stored in MongoDB through PyMongo when{" "}
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">MONGODB_URI</code>{" "}
                is configured, with an automatic demonstration fallback store when running without external database credentials.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" />
                Responsible ML & SHAP Interpretation
              </CardTitle>
              <CardDescription>Data leakage prevention & explainability guarantees</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
              <p>
                Train/test splitting uses stratification prior to statistical imputation or scaling, and{" "}
                <strong className="text-foreground">SMOTE is applied strictly to training data</strong>. Models
                are selected using Precision-Recall AUC (PR-AUC) rather than raw accuracy due to severe class imbalance.
              </p>
              <p>
                SHAP explanations highlight how input features influenced the model&apos;s risk score. They serve as{" "}
                <strong className="text-foreground">model-based decision support</strong> for fraud analysts—never
                standalone proof of fraud.
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-primary" />
              Configurable Risk Thresholds (Demonstration Defaults)
            </CardTitle>
            <CardDescription>{RISK_THRESHOLDS.disclaimer}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
              <p className="text-xs font-semibold uppercase text-emerald-500">Low Risk</p>
              <p className="mt-1 font-mono text-xl font-bold">
                &lt; {Math.round(RISK_THRESHOLDS.medium * 100)}%
              </p>
              <p className="mt-1 text-xs text-muted-foreground">Standard transaction approval band.</p>
            </div>
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
              <p className="text-xs font-semibold uppercase text-amber-500">Medium Risk</p>
              <p className="mt-1 font-mono text-xl font-bold">
                {Math.round(RISK_THRESHOLDS.medium * 100)}% –{" "}
                {Math.round(RISK_THRESHOLDS.high * 100) - 1}%
              </p>
              <p className="mt-1 text-xs text-muted-foreground">Eligible for step-up verification or review.</p>
            </div>
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4">
              <p className="text-xs font-semibold uppercase text-rose-500">High Risk</p>
              <p className="mt-1 font-mono text-xl font-bold">
                ≥ {Math.round(RISK_THRESHOLDS.high * 100)}%
              </p>
              <p className="mt-1 text-xs text-muted-foreground">Priority analyst escalation & SHAP inspection.</p>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <BookOpen className="h-4 w-4 text-primary" />
            Developer Branding & Support Contact
          </div>
          <DeveloperCard />
        </div>
      </div>
    </DashboardShell>
  );
}
