import type { Metadata } from "next";
import Link from "next/link";
import { getIdentity } from "@/server/access";
import { Brand } from "@/components/ui";
import { SignOut } from "@/components/actions";
import { SwitchAccount } from "@/components/admin-actions";
import "./globals.css";
export const metadata: Metadata = {
  icons: { icon: "/tax-iq-academy-logo.png" },
  title: {
    default: "TAX IQ ACADEMY — A little curiosity. A lot of possibility.",
    template: "%s | TAX IQ ACADEMY",
  },
  description:
    "Build practical skills at your own pace. Thoughtfully designed courses, clear lessons, and a space to keep growing.",
};
export const dynamic = "force-dynamic";
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const identity = await getIdentity();
  const user = identity?.user;
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <header className="site-header">
          <div className="header-inner">
            <Brand />
            <nav aria-label="Main navigation">
              <Link href="/courses">Explore courses</Link>
              <Link
                href={
                  user?.roles.includes("INSTRUCTOR") ||
                  user?.roles.includes("ADMIN")
                    ? "/instructor"
                    : "/teach"
                }
              >
                For instructors
              </Link>
              {user?.roles.includes("ADMIN") && (
                <Link href="/admin">Admin</Link>
              )}
            </nav>
            <div className="header-actions">
              {user ? (
                <>
                  <Link href="/dashboard" className="button small-button">
                    My learning{" "}
                    <span className="avatar">{user.name.slice(0, 1)}</span>
                  </Link>
                  <SignOut />
                </>
              ) : (
                <>
                  <Link href="/login" className="login-link">
                    Log in
                  </Link>
                  <Link className="button small-button" href="/register">
                    Start learning ↗
                  </Link>
                </>
              )}
            </div>
          </div>
        </header>
        {identity?.impersonating && (
          <aside className="impersonation-banner" aria-label="Account testing session">
            <span>Logged in as <strong>{identity.user.email}</strong></span>
            <SwitchAccount />
          </aside>
        )}
        <main id="main">{children}</main>
        <footer>
          <Brand />
          <span>A little progress, every day.</span>
          <div>
            <Link href="/courses">Explore</Link>
            <Link href="/teach">Teach with us</Link>
          </div>
          <small>© {new Date().getFullYear()} TAX IQ ACADEMY</small>
        </footer>
      </body>
    </html>
  );
}
