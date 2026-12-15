import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Estimate My Refund | Tax IQ Tax Prep",
  description: "Estimate your 2026 federal tax with W-2 wages, Schedule C business income, and eligible credits.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
