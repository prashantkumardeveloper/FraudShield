import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Cpu,
  Database,
  Layers,
  Lock,
  Shield,
  Sparkles,
  Zap,
} from "lucide-react";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { DeveloperCard } from "@/components/shared/DeveloperCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DEVELOPER_CONFIG } from "@/config/developer";

const FEATURES = [
  {
    icon: Zap,
    title: "Real-Time Scoring API",
    description:
      "FastAPI inference endpoint scores incoming payment events in milliseconds with Pydantic validation and risk classification.",
  },
  {
    icon: Layers,
    title: "Leakage-Free SMOTE Pipeline",
    description:
      "Stratified train/test splits with median/mode imputation, RobustScaler, and SMOTE applied strictly on training folds.",
  },
  {
    icon: Sparkles,
    title: "SHAP Explainable AI",
    description:
      "Global feature importance and per-transaction positive/negative SHAP contributions so analysts understand every prediction.",
  },
  {
    icon: BarChart3,
    title: "Imbalanced-Aware Evaluation",
    description:
      "Compares Logistic Regression, Random Forest, and XGBoost on PR-AUC, ROC-AUC, Recall, Precision, F1, and Confusion Matrix.",
  },
  {
    icon: Database,
    title: "MongoDB + Demo Fallback",
    description:
      "Persists scored transactions in MongoDB via PyMongo with automatic in-memory demonstration fallback when credentials are omitted.",
  },
  {
    icon: Lock,
    title: "Configurable Risk Thresholds",
    description:
      "Environment-driven Low, Medium, and High risk boundaries keep deployment flexible across environments without code edits.",
  },
];

const PIPELINE_STEPS = [
  {
    step: "01",
    title: "Ingest & Clean",
    detail: "Validate transaction schema, deduplicate events, and engineer behavioral velocity & night-window signals.",
  },
  {
    step: "02",
    title: "Stratify & Resample",
    detail: "Split data with stratification first, fit scalers only on train, and balance minority fraud class via SMOTE.",
  },
  {
    step: "03",
    title: "Train & Select",
    detail: "Benchmark Logistic Regression, Random Forest, and XGBoost; select winner by PR-AUC on held-out test data.",
  },
  {
    step: "04",
    title: "Score & Explain",
    detail: "Serve calibrated fraud probabilities via FastAPI and compute per-transaction SHAP feature attributions.",
  },
];

const TECH_STACK = [
  "Next.js 15 (App Router)",
  "TypeScript",
  "Tailwind CSS",
  "Recharts",
  "FastAPI",
  "Pydantic v2",
  "Scikit-learn",
  "Imbalanced-learn (SMOTE)",
  "XGBoost",
  "SHAP",
  "MongoDB / PyMongo",
  "Pytest",
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="fintech-grid relative overflow-hidden border-b border-border">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-primary/10 via-transparent to-background" />
          <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:py-24">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-7">
                <Badge className="px-3 py-1 text-xs">
                  <Shield className="h-3.5 w-3.5" />
                  Production-Grade ML & Explainable AI Platform
                </Badge>
                <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
                  Real-Time Transaction{" "}
                  <span className="bg-gradient-to-r from-primary via-indigo-400 to-cyan-400 bg-clip-text text-transparent">
                    Fraud Detection
                  </span>{" "}
                  with Explainable AI
                </h1>
                <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                  {DEVELOPER_CONFIG.projectName} combines an imbalanced-data SMOTE preprocessing pipeline,
                  multi-model benchmarking (Logistic Regression, Random Forest, XGBoost), and SHAP
                  feature attributions inside a fast, interpretable fintech SaaS workspace.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Link href="/dashboard">
                    <Button size="lg">
                      Open Analytics Dashboard
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href="/detect">
                    <Button size="lg" variant="outline">
                      <Activity className="h-4 w-4" />
                      Test Live Prediction
                    </Button>
                  </Link>
                </div>
                <div className="flex flex-wrap items-center gap-5 pt-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    Zero Data Leakage Pipeline
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    SHAP Waterfall & Global Insights
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    {DEVELOPER_CONFIG.attribution}
                  </span>
                </div>
              </div>

              {/* Dashboard Preview Card */}
              <div className="lg:col-span-5">
                <Card className="overflow-hidden border-primary/25 bg-card/95 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                      <span className="ml-2 font-mono text-xs text-muted-foreground">
                        live-scoring-preview
                      </span>
                    </div>
                    <Badge variant="destructive">High Risk</Badge>
                  </div>
                  <CardContent className="space-y-4 p-5">
                    <div className="flex items-baseline justify-between">
                      <div>
                        <p className="text-xs uppercase tracking-wider text-muted-foreground">
                          Model Fraud Probability
                        </p>
                        <p className="mt-1 font-mono text-3xl font-bold text-rose-500">94.2%</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">Sample Event</p>
                        <p className="font-mono text-sm font-semibold">$2,480.00 • Electronics</p>
                      </div>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div className="h-full w-[94%] rounded-full bg-gradient-to-r from-amber-500 to-rose-500" />
                    </div>

                    <div className="space-y-2 rounded-xl border border-border bg-background/60 p-3 text-xs">
                      <p className="font-semibold text-foreground">Top SHAP Model Drivers</p>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Device Trust Score = 0.14</span>
                        <span className="font-mono text-rose-500">+1.42 SHAP</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Amount Ratio = 7.2x avg</span>
                        <span className="font-mono text-rose-500">+0.98 SHAP</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Card-Not-Present (Online)</span>
                        <span className="font-mono text-rose-500">+0.67 SHAP</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
                      <span>Preview illustration — open Live Detection for real inference</span>
                      <Link href="/detect" className="font-medium text-primary hover:underline">
                        Try Now →
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Key Features */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="mb-10 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">Capabilities</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              Engineered for Financial Risk Teams & ML Transparency
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Every stage—from raw data validation and SMOTE balancing to FastAPI inference and SHAP visualization—is built end-to-end.
            </p>
          </div>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <Card key={feat.title} className="transition-all hover:border-primary/40">
                  <CardHeader>
                    <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <CardTitle>{feat.title}</CardTitle>
                    <CardDescription className="pt-1 leading-relaxed">
                      {feat.description}
                    </CardDescription>
                  </CardHeader>
                </Card>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section className="border-y border-border bg-muted/30">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <div className="mb-10 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">Workflow</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                How FraudShield Evaluates Every Transaction
              </h2>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {PIPELINE_STEPS.map((item) => (
                <Card key={item.step}>
                  <CardHeader>
                    <span className="font-mono text-xs font-bold text-primary">STEP {item.step}</span>
                    <CardTitle className="pt-1">{item.title}</CardTitle>
                    <CardDescription className="pt-1 leading-relaxed">
                      {item.detail}
                    </CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Tech Stack */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                <Cpu className="h-4 w-4" />
                Technology Stack
              </div>
              <h2 className="text-2xl font-bold tracking-tight">
                Decoupled Full-Stack & ML Architecture
              </h2>
              <p className="text-sm text-muted-foreground">
                Frontend is Vercel-ready via environment variables; FastAPI + SHAP + XGBoost run independently as a stateless REST scoring service.
              </p>
            </div>
            <div className="flex max-w-xl flex-wrap gap-2">
              {TECH_STACK.map((tech) => (
                <Badge key={tech} variant="secondary" className="px-3 py-1 text-xs">
                  {tech}
                </Badge>
              ))}
            </div>
          </div>
        </section>

        {/* Contact & Support / Developer Branding */}
        <section className="border-t border-border bg-muted/20">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Contact & Support
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight">
                  Built & Maintained by {DEVELOPER_CONFIG.name}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Reach out for technical walkthroughs, architecture questions, or engineering opportunities.
                </p>
              </div>
              <Link href="/about">
                <Button variant="outline">View Project Details & Support</Button>
              </Link>
            </div>
            <DeveloperCard />
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
