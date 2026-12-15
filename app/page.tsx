import { Suspense } from "react";
import Image from "next/image";
import { connection } from "next/server";
import { Estimator } from "./estimator";
import { disclaimer, taxRules } from "@/lib/tax/rules";

const parentHome = "https://taxiqtaxprep.com/home";

function HeaderLinks() {
  return (
    <nav className="prep-nav" aria-label="Tax IQ navigation">
      <a href={parentHome}>Home</a>
      <a href="https://taxiqtaxprep.com/partnership-opportunities">Partnership Opportunities</a>
      <a href="https://taxiqsoftware.us/webinar" target="_blank" rel="noopener noreferrer">Start Tax Business</a>
      <a href="https://taxiqacademy.com/">IRS Courses</a>
      <a href="/" aria-current="page">Estimate My Refund</a>
    </nav>
  );
}

export default function Home() {
  return (
    <>
      <header className="site-header prep-header">
        <div className="site-width header-inner">
          <a className="prep-home" href={parentHome} aria-label="Tax IQ Tax Prep home">
            <Image className="brand-logo" src="/tax-iq-tax-prep.png" alt="Tax IQ Software" width={249} height={158} unoptimized />
          </a>
          <div className="prep-desktop-menu"><HeaderLinks /></div>
          <details className="prep-mobile-menu">
            <summary><span className="prep-menu-icon" aria-hidden="true" />Menu</summary>
            <HeaderLinks />
          </details>
        </div>
      </header>
      <main className="tax-workspace">
        <section className="hero">
          <div className="hero-inner">
            <span className="year"><span aria-hidden="true" /> {taxRules.year} tax year</span>
            <h1>Estimate My <em>Refund</em></h1>
            <p>Estimate your federal refund or balance due using your W-2 wages, Schedule C business income, and eligible tax credits.</p>
          </div>
        </section>
        <Estimator />
        <p className="disclaimer">{disclaimer}</p>
      </main>
      <Suspense fallback={<footer className="prep-footer">Tax IQ Tax Prep</footer>}>
        <Copyright />
      </Suspense>
    </>
  );
}

async function Copyright() {
  await connection();
  return <footer className="prep-footer">© {new Date().getFullYear()} <a href={parentHome}>Tax IQ Tax Prep</a></footer>;
}
