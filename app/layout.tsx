import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tax IQ Academy Tax Estimator",
  description: "Estimate your 2026 federal tax refund or balance due with your W-2 information.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
