export interface DeveloperConfig {
  readonly name: string;
  readonly role: string;
  readonly email: string;
  readonly mobile: string;
  readonly mobileHref: string;
  readonly emailHref: string;
  readonly copyright: string;
  readonly attribution: string;
  readonly projectName: string;
  readonly projectTagline: string;
}

export const DEVELOPER_CONFIG: DeveloperConfig = {
  name: "Prashant Kumar",
  role: "Full Stack & Machine Learning Engineer",
  email: "developer.prashant.kumar@gmail.com",
  mobile: "+91 8102985206",
  emailHref: "mailto:developer.prashant.kumar@gmail.com",
  mobileHref: "tel:+918102985206",
  copyright: "© 2026 FraudShield. All Rights Reserved.",
  attribution: "Developed by Prashant Kumar.",
  projectName: "FraudShield",
  projectTagline: "Real-Time Transaction Fraud Detection & Explainable AI Platform",
} as const;
