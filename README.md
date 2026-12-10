This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Database connections

Open `/database-status` to check each configured database with a read-only `SELECT 1`. Set the connection URLs in `.env.local` and restart the app.

```dotenv
DATABASE_URL=postgresql://user:password@localhost:5432/database
MYSQL_DATABASE_URL=mysql://user:password@localhost:3306/database
```

## WordPress account login

Open the app and sign in with a WordPress username or email and password. The dashboard lists the signed-in user's LearnPress enrollments. The profile page shows account details from WordPress. Both pages read through `MYSQL_DATABASE_URL`, and Next.js creates its own session. Set `WORDPRESS_TABLE_PREFIX` to the prefix of your WordPress tables. It defaults to `zta_` for the TIQA database.

Students can update their display name, first and last names, and bio. Profile editing requires permission to update the WordPress users table and insert or update user metadata. The app displays the existing LearnPress profile photo when available, using the WordPress uploads URL. Set `WORDPRESS_UPLOADS_URL` if the browser needs a different uploads base URL.

Set `AUTH_SESSION_SECRET` in `.env.local` to a unique random secret. Generate one with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`, then restart the app. For deployment, set the secret in the host's environment and serve the login over HTTPS.

This database-backed login verifies standard WordPress password hashes. WordPress login plugins, MFA, and WordPress session revocation do not apply to the Next.js session. The built-in attempt limit runs per app process.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
