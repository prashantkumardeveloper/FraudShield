import Link from "next/link";
import { Mail, Phone, Shield } from "lucide-react";
import { DEVELOPER_CONFIG } from "@/config/developer";

export function Footer() {
  return (
    <footer className="border-t border-border bg-card/40">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-semibold">
            <Shield className="h-4 w-4 text-primary" />
            <span>{DEVELOPER_CONFIG.projectName}</span>
          </div>
          <p className="text-xs text-muted-foreground">
            {DEVELOPER_CONFIG.copyright} {DEVELOPER_CONFIG.attribution}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          <a
            href={DEVELOPER_CONFIG.emailHref}
            className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
          >
            <Mail className="h-3.5 w-3.5 text-primary" />
            {DEVELOPER_CONFIG.email}
          </a>
          <a
            href={DEVELOPER_CONFIG.mobileHref}
            className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
          >
            <Phone className="h-3.5 w-3.5 text-primary" />
            {DEVELOPER_CONFIG.mobile}
          </a>
          <Link href="/about" className="font-medium text-primary hover:underline">
            Support & Attribution
          </Link>
        </div>
      </div>
    </footer>
  );
}
