import type { Metadata } from "next";
import { DM_Sans, Manrope } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { logout } from "./login/actions";
import { readSession } from "./login/session";
import StudentLinks from "./student-links";
import "./globals.css";

const dmSans = DM_Sans({ variable: "--font-body", subsets: ["latin"] });
const manrope = Manrope({ variable: "--font-heading", subsets: ["latin"] });

export const metadata: Metadata = {
  title: {
    default: "Sign in | TAX IQ ACADEMY",
    template: "%s | TAX IQ ACADEMY",
  },
  description: "View your Tax IQ Academy courses and profile.",
  icons: { icon: "/tax-iq-academy-logo.png" },
};

function Brand() {
  return (
    <Link href="/" className="brand">
      <Image src="/tax-iq-academy-logo.png" width={301} height={199} alt="TAX IQ ACADEMY" />
    </Link>
  );
}

async function StudentNavigation() {
  if (!(await readSession())) return null;
  return (
    <nav className="student-nav" aria-label="Student navigation">
      <StudentLinks />
      <form action={logout}>
        <button className="button small-button">Sign out</button>
      </form>
    </nav>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${dmSans.variable} ${manrope.variable}`}>
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <header className="site-header">
          <div className="header-inner">
            <Brand />
            <Suspense>
              <StudentNavigation />
            </Suspense>
          </div>
        </header>
        <main id="main">{children}</main>
        <footer className="site-footer">
          <small>© TAX IQ ACADEMY</small>
        </footer>
      </body>
    </html>
  );
}
