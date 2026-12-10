# Giftcode Distributor

A Next.js App Router application for managing users, registered devices, and game giftcode distribution.

## Requirements

- Node.js 22 or newer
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

## Mini Browser global availability control

The admin sidebar includes **Mini Browser** at `/admin/browser`. The setting is stored in MongoDB (`MiniBrowserSetting`) and users receive ON/OFF updates through the Ably `mini-browser-control` channel without refreshing an open page. User browser navigation and the `/browser` access page also refresh the setting every 10 seconds as a fallback when Ably is unavailable. The browser entry point is hidden while disabled.

Extend the server-side Ably API key capabilities to allow **publish** and **subscribe** on `mini-browser-control` as well as the existing `giftcode-updates` and `automation-alerts` channels. The `/api/ably/mini-browser-token` endpoint issues authenticated, short-lived subscribe-only tokens. Do not expose `ABLY_API_KEY` in a `NEXT_PUBLIC_` variable.

This stage implements the global availability switch and the user-facing browser workspace shell. It does not embed or automate a third-party website yet; that destination and any permitted interaction must be configured separately.

## Mini Browser workspace and global control

The user workspace includes `/browser`; administrators manage its global availability and HTTPS destination at `/admin/browser`. The setting is stored in MongoDB (`BrowserControl`). Changes publish `mini-browser-state` on the Ably `mini-browser-control` channel. Authenticated user tabs subscribe through the existing `/api/ably/token` endpoint and also poll `/api/browser/control` every 10 seconds as a fallback. The `/browser` page is embedded using an iframe; it is not a native Chromium browser.

The destination must permit iframe embedding. Some sites block framing with Content-Security-Policy `frame-ancestors` or `X-Frame-Options`; those sites can only be opened externally using the Open link. Browser same-origin rules prevent GiftcodeHub from reading or controlling third-party page fields or buttons unless the destination operator provides an authorized integration. The global switch controls the embedded workspace inside GiftcodeHub, not external tabs that a user has already opened.

The Mini Browser and theme UI require no additional package beyond the Ably device/server packages already present in `package.json`. Configure the server-only `ABLY_API_KEY` with `publish` and `subscribe` capabilities for `giftcode-updates`, `automation-alerts`, and `mini-browser-control`. Never expose the key through a `NEXT_PUBLIC_` variable.


## Package installation note

This source bundle intentionally does not include `package-lock.json`: the dependency set was updated to include the Ably SDKs, so generate a fresh lockfile from this `package.json` by running `npm install` before deployment. Use `npm install` rather than `npm ci` for the first install.
