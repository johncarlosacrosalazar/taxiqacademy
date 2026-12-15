import { Suspense } from "react";
import Image from "next/image";
import { connection } from "next/server";
import { Estimator } from "./estimator";
import { disclaimer, taxRules } from "@/lib/tax/rules";

export default function Home() {
  return (
    <>
      <header className="site-header">
        <div className="site-width header-inner">
          <Image className="brand-logo" src="/tiqa-logo.png" alt="Tax IQ Academy" width={301} height={199} unoptimized />
          <span className="header-caption">Tax Estimator</span>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="hero-inner">
            <span className="year"><span aria-hidden="true" /> {taxRules.year} tax year</span>
            <p className="hero-label">Tax IQ Academy Tax Estimator</p>
            <h1>Estimate My <em>Tax Refund</em></h1>
            <p>Get a clearer picture of your federal refund or balance due using your <span className="whitespace-nowrap">W-2</span> wages, withholding, and eligible child credits.</p>
          </div>
        </section>
        <Estimator />
        <p className="disclaimer">{disclaimer}</p>
      </main>
      <Suspense fallback={<footer>Tax IQ Academy</footer>}>
        <Copyright />
      </Suspense>
    </>
  );
}

async function Copyright() {
  await connection();
  return <footer>© {new Date().getFullYear()} Tax IQ Academy</footer>;
}
