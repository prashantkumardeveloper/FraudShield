import type { Metadata } from "next";
import { ThemeProvider } from "@/components/shared/ThemeProvider";
import { ToastProvider } from "@/components/shared/Toaster";
import { DEVELOPER_CONFIG } from "@/config/developer";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: `${DEVELOPER_CONFIG.projectName} — Real-Time Transaction Fraud Detection`,
    template: `%s | ${DEVELOPER_CONFIG.projectName}`,
  },
  description: `${DEVELOPER_CONFIG.projectTagline}. ${DEVELOPER_CONFIG.attribution}`,
  authors: [{ name: DEVELOPER_CONFIG.name }],
  creator: DEVELOPER_CONFIG.name,
  keywords: [
    "Fraud Detection",
    "Machine Learning",
    "SHAP Explainable AI",
    "FastAPI",
    "Next.js",
    "XGBoost",
    "SMOTE",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
