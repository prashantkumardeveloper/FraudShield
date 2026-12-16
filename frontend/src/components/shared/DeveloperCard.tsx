import { Mail, Phone, ShieldCheck, UserCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DEVELOPER_CONFIG } from "@/config/developer";

export function DeveloperCard({ compact = false }: { compact?: boolean }) {
  return (
    <Card className="border-primary/20 bg-gradient-to-br from-card via-card to-primary/5">
      <CardHeader className={compact ? "pb-3" : undefined}>
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <CardTitle className="text-base">{DEVELOPER_CONFIG.name}</CardTitle>
            <CardDescription>{DEVELOPER_CONFIG.role}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <a
            href={DEVELOPER_CONFIG.emailHref}
            className="flex items-center gap-2.5 rounded-lg border border-border bg-background/70 px-3.5 py-2.5 text-sm transition-colors hover:border-primary/40 hover:bg-accent"
          >
            <Mail className="h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Email</p>
              <p className="truncate font-medium">{DEVELOPER_CONFIG.email}</p>
            </div>
          </a>
          <a
            href={DEVELOPER_CONFIG.mobileHref}
            className="flex items-center gap-2.5 rounded-lg border border-border bg-background/70 px-3.5 py-2.5 text-sm transition-colors hover:border-primary/40 hover:bg-accent"
          >
            <Phone className="h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Mobile</p>
              <p className="truncate font-medium">{DEVELOPER_CONFIG.mobile}</p>
            </div>
          </a>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
            {DEVELOPER_CONFIG.attribution}
          </span>
          <span>{DEVELOPER_CONFIG.copyright}</span>
        </div>
      </CardContent>
    </Card>
  );
}
