# Giftcode Distributor

A Next.js App Router application for managing users, registered devices, and game giftcode distribution.

## Requirements

- Node.js 20.9 or newer
- MongoDB connection string

## Setup

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env.local`.
3. Set `MONGODB_URI` to your MongoDB connection string.
4. Set `SESSION_SECRET` to a long, random secret.
5. Start the development server: `npm run dev`
6. Open `http://localhost:3000`.

## Important

- The root layout is `src/app/layout.js`. Keep it in place.
- Do not commit `.env.local`; it contains private credentials and is ignored by Git.
- Public registration creates normal user accounts. Admin access must be assigned securely in the database; never add a public admin-role selector.
- Live device status is based on a browser heartbeat. It reflects a recently active browser session, not guaranteed physical-device identity.
- Device and browser details are approximate and can be affected by browser privacy features or user-agent changes.

## Commands

- `npm run dev` — development server
- `npm run build` — production build
- `npm run start` — production server
- `npm run lint` — ESLint

## Ably realtime notifications (Netlify)

The member Giftcode page subscribes to Ably channel `giftcode-updates`. The server publishes a minimal `giftcode-updated` event after a code is published or revoked. The event does not contain the giftcode; each browser refetches `/api/giftcodes`, where MongoDB delivery rules and per-device delays are enforced. A 5-second polling fallback stays enabled when Ably is unavailable (and a slower 30-second safety poll remains while realtime is connected).

1. Create an Ably app and copy an API key. In the key's capabilities, allow `publish` and `subscribe` on the `giftcode-updates` channel (the API key remains server-only).
2. Add `ABLY_API_KEY` to `.env.local` for local testing and to Netlify Site configuration → Environment variables for deployment. Keep it server-side; do not use `NEXT_PUBLIC_ABLY_API_KEY`.
3. Use Node.js 22 or newer for the Netlify build/runtime. `.nvmrc` and `netlify.toml` set Node 22.
4. Install dependencies with `npm install`, then deploy. `@ably/pubsub-device` runs in the browser and `@ably/pubsub-server` signs scoped tokens and publishes from server routes. The repository lockfile is intentionally omitted so `npm install` can generate a fresh lockfile including the Ably v3 packages.

`REDIS_URL` is not required for this Ably setup.


## Automation monitor

The admin sidebar includes **Automation**. The monitor records successful Copy-button actions on the member Giftcode page and groups them by user/device. The server uses burst volume and repeated timing patterns as review signals; a flagged result is not proof that a user is running a bot. Events are retained for 90 days. Admins can block or unblock a device; blocking revokes that device's active sessions. This is browser-cookie/device-record blocking, not a permanent identity ban if a user clears browser storage or changes device.

The admin monitor receives `automation-alert` events on the Ably `automation-alerts` channel. Extend the Ably API key capabilities to allow **publish** and **subscribe** on both `giftcode-updates` and `automation-alerts`. The browser receives a short-lived subscribe-only token; keep `ABLY_API_KEY` server-side. A 10-second admin refresh remains as a fallback.

### Detection signals

The current first-pass review score uses these combined signals: 10 or more copy actions in 10 seconds, 25 or more in 60 seconds, multiple client-reported intervals at or below 120 ms, and at least eight repeated intervals with very low variation. A score of 60 or more creates a review flag. The admin alert is sent once per device per five minutes while the signal remains active. Thresholds are intentionally review-oriented and should be tuned against real user behavior before automatic enforcement.
