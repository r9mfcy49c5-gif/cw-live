# CW Live

CW Live is a private, live sports experience platform. The first playable vertical
slice uses MLB replay data behind a provider-neutral server contract.

## Getting Started

CW Live requires Node.js 24 or newer. The hosted-room MVP uses Node's built-in
SQLite module, so no database package or external account is required for local
development.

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

Open
[`/rooms/mlb/cw-mlb-20260722-bos-nyy`](http://localhost:3000/rooms/mlb/cw-mlb-20260722-bos-nyy)
to run the interactive 45-second game-room replay. Every game uses the same
shareable `/rooms/mlb/:gameId` route and displays its score, inning, outs,
baserunners, matchup, feed state, and recent plays without hard-coded game data.
The legacy `/rooms/mlb-demo` URL redirects to this room.

Live-provider rooms poll the server adapter automatically. Scheduled, delayed,
stale, final, loading, and error states each remain understandable on desktop
and mobile, while replay rooms include deterministic playback controls for
end-to-end demos.

## Hosted rooms and invites

Visit [`/sign-in`](http://localhost:3000/sign-in) to create a host account, then
use [`/experiences/new`](http://localhost:3000/experiences/new) to select an MLB
game and create a persistent private room. Hosts can rename the room, close or
open guest access, generate links that expire after 1–168 hours, and remove
guest members. Guests only provide a display name; they do not need an account.

Passwords are derived with scrypt and random salts. Host sessions, guest
sessions, and invite tokens are random; only their SHA-256 digests are stored.
Session cookies are HTTP-only and SameSite, and every room-setting mutation
rechecks authenticated host ownership on the server.

Local data defaults to `data/cw-live.sqlite`, which is ignored by Git. Override
it with `CW_LIVE_DATABASE_PATH` when running on a persistent mounted volume.
This file-backed adapter is intended for local or self-hosted MVP deployments;
the production launch milestone should replace it with hosted durable storage
before deploying to an ephemeral serverless filesystem.

## MLB data contract

The UI consumes only CW Live models from `lib/mlb/types.ts`. Provider adapters
implement `MlbProvider` from `lib/mlb/provider.ts`; vendor-specific fields and
credentials stay on the server.

Available MLB endpoints:

- `GET /api/mlb/games?date=2026-07-22`
- `GET /api/mlb/games/:gameId?at=15`
- `GET /api/mlb/games/:gameId/events?after=58&at=45`

The `at` query selects a deterministic replay frame in seconds and is ignored by
live providers. The `after` query returns events after a known sequence number;
with replay, `at` also prevents future events from appearing early.

### SportsDataIO live provider

The optional SportsDataIO adapter uses the Games by Date and Play-by-Play feeds,
normalizes their payloads into the same CW Live contract, and keeps the API key
in server-only requests. It includes bounded retries for transient failures, a
short in-memory cache, and a marked-stale fallback for recent snapshots.

After obtaining your own SportsDataIO key, set these values in `.env.local`:

```bash
MLB_PROVIDER=sportsdataio
SPORTSDATAIO_API_KEY=your-server-side-key
```

Never prefix the key with `NEXT_PUBLIC_` or commit `.env.local`. Without a key,
keep `MLB_PROVIDER=replay`; the application remains fully usable with the
deterministic fixture feed.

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
