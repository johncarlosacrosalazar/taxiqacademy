# Tax IQ Academy Tax Estimator

A two-step U.S. federal tax estimator for tax year 2026 covering W-2 wages, Schedule C business income, and eligible credits. When someone clicks Calculate Estimate, the app calculates the result and automatically saves their contact and estimate. The form explains what it stores before calculation, and marketing consent is optional. The save endpoint validates the request again, recalculates, and atomically writes the contact and estimate. Results stay available to print or retry if saving fails.

## Local setup

Use Node.js 22, npm, and Docker Compose. A PostgreSQL server you already run also works. In that case, create a dedicated database and point `DATABASE_URL` at it.

1. Run `npm ci`.
2. Copy `.env.example` to `.env`. Set a local PostgreSQL password in `POSTGRES_PASSWORD` and put the same password, URL-encoded if needed, in `DATABASE_URL`. Keep `APP_ORIGIN=http://localhost:3000` for the default local URL.
3. Run `docker compose up -d --wait`. Compose listens on port 5433 on your machine.
4. Run `npx prisma generate`.
5. Run `npx prisma migrate deploy`.
6. Run `npm run db:seed` to load the verified tax-rule metadata.
7. Run `npm run dev` and open `http://localhost:3000`.

In Windows PowerShell, use `Copy-Item .env.example .env` to copy the file. If script execution is disabled, replace `npm` and `npx` with `npm.cmd` and `npx.cmd`. Use the exact origin configured in `APP_ORIGIN`, including the port.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

For the PostgreSQL integration test, use a disposable migrated and seeded database. In PowerShell, run:

```powershell
$env:RUN_DB_TESTS = '1'
node --env-file=.env --import tsx --test tests/*.test.ts
Remove-Item Env:RUN_DB_TESTS
```

On macOS or Linux, run `RUN_DB_TESTS=1 node --env-file=.env --import tsx --test tests/*.test.ts`. The test sends synthetic data through the calculate and save route handlers and removes its contact and estimate rows afterwards.

## Deployment

Use Node.js 22 and a reachable PostgreSQL database. Configure the hosting installer to include development dependencies, which are required during the build. For a manual deployment, stop any development server in the same checkout and run `npm ci --include=dev` before running `npm run deploy`.

The deploy script uses the installed dependencies to generate Prisma Client, build the app, apply pending migrations, load tax rules, and create the root admin if needed. After it succeeds, run `npm start` to serve the production build. In PowerShell, use `npm.cmd` if script execution is disabled.

- `DATABASE_URL` is required for saving and migrations. Use a server-only database URL, a dedicated database role, and TLS as required by your provider. Apply migrations and seed the same database before accepting traffic.
- `APP_ORIGIN` is the exact browser origin, such as `https://estimator.example.com`, with no trailing slash. Use HTTPS in production. Local development uses `http://localhost:3000` by default.
- `ADMIN_ROOT_PASSWORD` is needed when the target database has no root admin. Use a unique password of 16–128 characters. Later deployments preserve the existing password.
- `POSTGRES_PASSWORD` is for the local Compose service. Hosted PostgreSQL uses credentials in `DATABASE_URL`.
- `TRUSTED_CLIENT_IP_HEADER` is optional. Set it only if your reverse proxy removes any incoming value and overwrites the header with one validated client IP. Save limits are shared through PostgreSQL, with 10 requests per client and 180 globally per 10-minute window when a trusted IP is available, or 30 globally without one. Expired buckets are removed on accepted requests. Configure ingress request limits for higher-traffic deployments.

Set deployment variables in the hosting environment or in `.env`. The save endpoint accepts same-origin JSON POST requests up to 4 KiB and exposes no record URL. A browser-generated idempotency key makes repeated saves safe even if the original response was lost. Name, email, consent, inputs, and breakdown live in PostgreSQL. Set access controls, retention, and backup policies before collecting real contact data.

## Tax-year rules and assumptions

Tax year **2026**, rule version **us-federal-2026-v2**, verified **2026-12-16**. Values and source URLs are versioned in `lib/tax/rules.ts`. The database stores source metadata linked to each saved estimate.

- [IRS Rev. Proc. 2025-32, §§ 4.01, 4.05, and 4.14](https://www.irs.gov/irb/2025-45_IRB) for brackets, deductions and child credit amounts.
- [IRS 2026 Schedule 8812](https://www.irs.gov/pub/irs-pdf/f1040s8.pdf) for credit phaseouts, earned-income threshold, percentage and refund limits.
- [IRS Child Tax Credit guidance](https://www.irs.gov/credits-deductions/individuals/child-tax-credit) and [Schedule 8812 instructions](https://www.irs.gov/instructions/i1040s8) for qualifying children and identification rules.
- [IRS 2026 guidance on federal public benefits](https://www.irs.gov/irb/2026-38_irb) for the eligibility limitation applicable to refunded benefits. The supported scope restricts filers to U.S. citizens or nationals.
- [IRS Publication 501](https://www.irs.gov/publications/p501) for filing status, dependents, and standard deduction eligibility.
- [IRS Publication 505, 2026 Worksheet 2-4](https://www.irs.gov/publications/p505) for the age cutoff and basic standard deduction.

Supported statuses are single, married filing jointly, and head of household for an unmarried filer who pays over half of home costs and has a qualifying child who lives with them for more than half the year and is claimed as a dependent. Every filer must meet the form's scope requirements. Joint filers combine both spouses' W-2 Box 1 and Box 2 amounts. Schedule C inputs use each spouse?s gross business income after cost of goods sold, deductible expenses, and Social Security wages. The estimate includes regular self-employment tax, its half-tax deduction, and the simplified qualified business income deduction for active businesses within the Form 8995 income threshold. Federal estimated payments offset the tax due. For three or more qualifying children, select the exact count up to 10. The estimator uses the earned-income method for ACTC. The alternative payroll-tax method for three or more qualifying children is outside its scope.

The engine parses amounts into integer cents, accumulates unrounded tax across rate bands, and rounds tax and the earned-income limit to the nearest cent, with half cents rounded up. It applies the statutory phaseout for each $1,000 or fraction over the threshold. The estimator uses marginal rates throughout. Actual returns may use IRS tax tables and whole-dollar rounding, so totals can differ.

EITC uses a separate qualifying child count and the 2026 credit rates and phaseouts. The estimate can differ slightly from the IRS lookup table. The dependent care credit uses the 2026 rates, expense limits, earned-income limits, and available income tax. The estimate excludes employer dependent care benefits and deemed income for a student or disabled spouse. [IRS Publication 596](https://www.irs.gov/publications/p596) ? [IRS dependent care guidance](https://www.irs.gov/credits-deductions/individuals/child-and-dependent-care-credit-information)

Outside scope are other filing statuses, territories, international and investment income, K-1 income, prior business losses, taxpayers eligible for age or blindness additions, itemizing, other deductions and credits, state taxes, AMT, and other federal taxes such as Additional Medicare Tax. The app does not prepare or file returns.

## Branding

The public estimator uses the Tax IQ Tax Prep logo, locally served Inter font, and the parent site?s navy-and-gold palette. Its navigation links back to the parent site and marks Estimate My Refund as the current page. [Tax IQ Tax Prep](https://taxiqtaxprep.com/home)

## Admin panel

Apply migrations with `npx prisma migrate deploy` and regenerate the Prisma client with `npx prisma generate`. Set `ADMIN_ROOT_PASSWORD` in `.env` to a unique password of 16–128 characters. Run `npm run db:seed:admin`, then open `/admin` and sign in as `root` with that password. You can remove the password from the environment after seeding. The application stores a salted hash and rerunning the seeder preserves the existing account.

The panel lists contact names, emails, marketing choices, and timestamps for estimates saved after someone clicks Calculate Estimate. Admin sign-in uses a PostgreSQL-backed attempt limit and revocable eight-hour sessions. Serve the panel over HTTPS in production.
