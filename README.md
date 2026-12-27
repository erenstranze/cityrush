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

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
# Eskişehir city data

Apply `supabase/migrations/0005_city_territories.sql` before deploying the city-aware app, then run `npm run db:seed:eskisehir` to create or update the Eskişehir H3 territories and missions. The seed is repeatable and does not delete profiles, territory ownership, influence, activity, or completion history. Existing territory rows are tagged as legacy Ankara data by the migration and remain stored.


# Player progress reset (admin CLI)

Reset one real account's mission progress (demo accounts, the city seed, and every other profile are protected). The command is CLI-only; there is no web route for it.

```bash
ALLOW_PLAYER_PROGRESS_RESET=true npm run db:reset-player -- --username <username> --confirm RESET:<username> --apply
```

Target selection (exactly one required): `--username <username>` or `--profile-id <id>`. The target must be a real auth-backed profile, and `--confirm` must be the exact token `RESET:<username>`. `--apply` and `ALLOW_PLAYER_PROGRESS_RESET=true` are required safety gates.
