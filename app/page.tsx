import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Estimator } from "./estimator";
import { BannerParticles } from "./banner-particles";
import { RefundIntro } from "./refund-intro";
import { disclaimer, taxRules } from "@/lib/tax/rules";

const parentHome = "https://taxiqtaxprep.com/";

function HeaderLinks() {
  return (
    <nav className="prep-nav" aria-label="Tax IQ navigation">
      <a href={parentHome}>Home</a>
      <a href="https://taxiqtaxprep.com/partnership-opportunities">Partnership Opportunities</a>
      <a href="https://taxiqsoftware.us/webinar" target="_blank" rel="noopener noreferrer">Start Tax Business</a>
      <a href="https://taxiqacademy.com/">IRS Courses</a>
      <Link href="/" aria-current="page">Estimate My Refund</Link>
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
        <section className="prep-banner" aria-labelledby="filing-banner-title">
          <div className="prep-banner-portrait">
            <Image
              className="prep-banner-image"
              src="/tax-iq-refund-banner.webp"
              alt=""
              fill
              sizes="(max-width: 640px) 100vw, 58vw"
              fetchPriority="high"
              loading="eager"
            />
          </div>
          <BannerParticles />
          <div className="prep-banner-copy">
            <p id="filing-banner-title" className="prep-banner-title">
              <strong>FILE WITH TAX IQ</strong>
              <span>From The Comfort Of</span>
              <span>Your Home</span>
            </p>
          </div>
        </section>
        <section className="refund-section" aria-labelledby="refund-title">
          <RefundIntro year={taxRules.year} />
          <Estimator />
        </section>
        <p className="disclaimer">{disclaimer}</p>
      </main>
      <SiteFooter />
    </>
  );
}

function SiteFooter() {
  return (
    <footer className="prep-footer">
      <div className="prep-footer-inner">
        <div className="prep-footer-columns">
          <nav aria-label="Get to know Tax IQ">
            <h2>GET TO KNOW</h2>
            <ul>
              <li><a href={parentHome}>HOME</a></li>
              <li><a href={parentHome + "partnership-opportunities"}>PARTNERSHIP OPPORTUNITIES</a></li>
              <li><a href="https://taxiqacademy.com/">LEARN MORE</a></li>
            </ul>
          </nav>
          <section>
            <h2>CUSTOMER CARE</h2>
            <address>
              <ul>
                <li><a href="https://www.google.com/maps/search/?api=1&query=1312+E+Robinson+St+Orlando+FL+32801">1312 E Robinson St, Orlando Florida 32801</a></li>
                <li><a href="tel:+14076343700">(407) 634-3700</a></li>
                <li><a href="mailto:contact@taxiqacademy.com">contact@taxiqacademy.com</a></li>
              </ul>
            </address>
          </section>
          <section>
            <h2>Hours</h2>
            <ul>
              <li>Monday-Friday: 9AM-5PM</li>
              <li>Saturday: CLOSED</li>
              <li>Sunday: CLOSED</li>
            </ul>
          </section>
          <nav aria-label="Legal">
            <h2>LEGAL</h2>
            <ul>
              <li><a href={parentHome + "terms-of-use"}>TERMS OF USE</a></li>
              <li><a href={parentHome + "privacy-policy"}>PRIVACY POLICY</a></li>
            </ul>
          </nav>
        </div>
        <div className="prep-footer-bottom">
          <a href={parentHome} aria-label="Tax IQ Tax Prep home">
            <Image className="brand-logo" src="/tax-iq-tax-prep.png" alt="Tax IQ Software" width={249} height={158} unoptimized />
          </a>
          <nav className="prep-social" aria-label="Social media">
            <a href="https://www.facebook.com/taxiqacademy/" aria-label="Facebook">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M24 12a12 12 0 1 0-13.88 11.85v-8.38H7.08V12h3.04V9.36c0-3 1.79-4.66 4.53-4.66 1.31 0 2.69.23 2.69.23v2.95h-1.52c-1.49 0-1.95.92-1.95 1.87V12h3.33l-.53 3.47h-2.8v8.38A12 12 0 0 0 24 12Z" />
              </svg>
            </a>
            <a href="https://www.instagram.com/taxiqacademy/" aria-label="Instagram">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect x="2" y="2" width="20" height="20" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="18" cy="6" r="1" fill="currentColor" stroke="none" />
              </svg>
            </a>
          </nav>
          <Suspense fallback={null}>
            <Copyright />
          </Suspense>
        </div>
      </div>
    </footer>
  );
}

async function Copyright() {
  await connection();
  return <p className="prep-copyright">© Copyright {new Date().getFullYear()}. Tax IQ Academy. All Rights Reserved.</p>;
}
