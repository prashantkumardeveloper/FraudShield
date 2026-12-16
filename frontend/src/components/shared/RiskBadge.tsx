import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { RiskLevel } from "@/types/fraud";

export function RiskBadge({ level }: { level: RiskLevel }) {
  if (level === "High") {
    return (
      <Badge variant="destructive">
        <ShieldAlert className="h-3 w-3" />
        High Risk
      </Badge>
    );
  }
  if (level === "Medium") {
    return (
      <Badge variant="warning">
        <AlertTriangle className="h-3 w-3" />
        Medium Risk
      </Badge>
    );
  }
  return (
    <Badge variant="success">
      <CheckCircle2 className="h-3 w-3" />
      Low Risk
    </Badge>
  );
}

export function StatusBadge({ isFraud }: { isFraud: boolean }) {
  return isFraud ? (
    <Badge variant="destructive">Flagged Fraud</Badge>
  ) : (
    <Badge variant="success">Legitimate</Badge>
  );
}
