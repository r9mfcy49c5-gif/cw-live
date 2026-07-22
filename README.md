# CW Live

CW Live is a private, live sports experience platform. The first playable vertical
slice uses MLB replay data behind a provider-neutral server contract.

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

The default `MLB_PROVIDER=replay` source is deterministic and needs no external
account. Copy `.env.example` to `.env.local` when you are ready to add local
configuration.

Open [`/rooms/mlb-demo`](http://localhost:3000/rooms/mlb-demo) to run the
interactive 45-second game-room replay with score, count, bases, matchup, and
incremental play events.

## MLB data contract

The UI consumes only CW Live models from `lib/mlb/types.ts`. Provider adapters
implement `MlbProvider` from `lib/mlb/provider.ts`; vendor-specific fields and
credentials stay on the server.

Available replay endpoints:

- `GET /api/mlb/games?date=2026-07-22`
- `GET /api/mlb/games/:gameId?at=15`
- `GET /api/mlb/games/:gameId/events?after=58&at=45`

The `at` query selects a deterministic replay frame in seconds. The `after`
query returns events after a known sequence number and `at` prevents future replay
events from appearing early.

Run the provider and route contract tests with:

```bash
npm test
```

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
