export interface RiskThresholdConfig {
  medium: number;
  high: number;
  decisionBoundary: number;
  disclaimer: string;
}

const parseThreshold = (raw: string | undefined, fallback: number): number => {
  if (!raw) return fallback;
  const parsed = Number.parseFloat(raw);
  if (Number.isNaN(parsed) || parsed <= 0 || parsed >= 1) return fallback;
  return parsed;
};

/**
 * Configurable risk classification thresholds.
 * Values default to demonstration thresholds (Medium >= 0.35, High >= 0.70)
 * and can be overridden via environment variables without editing source code.
 */
export const RISK_THRESHOLDS: RiskThresholdConfig = {
  medium: parseThreshold(process.env.NEXT_PUBLIC_RISK_THRESHOLD_MEDIUM, 0.35),
  high: parseThreshold(process.env.NEXT_PUBLIC_RISK_THRESHOLD_HIGH, 0.70),
  decisionBoundary: 0.50,
  disclaimer:
    "Thresholds are demonstration defaults (Low < 35%, Medium 35–69%, High >= 70%) and are configurable via environment variables.",
};
