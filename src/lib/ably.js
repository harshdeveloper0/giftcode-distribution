import "server-only";

import { createHttpClient } from "@ably/pubsub-server";

export const GIFT_CODE_CHANNEL = "giftcode-updates";
export const GIFT_CODE_EVENT = "giftcode-updated";
export const AUTOMATION_ALERT_CHANNEL = "automation-alerts";
export const AUTOMATION_ALERT_EVENT = "automation-alert";
export const MINI_BROWSER_CHANNEL = "mini-browser-control";
export const MINI_BROWSER_EVENT = "mini-browser-state";

let ablyClient;

export function getAblyClient() {
  const apiKey = process.env.ABLY_API_KEY?.trim();

  if (!apiKey) return null;

  if (!ablyClient) {
    ablyClient = createHttpClient({ key: apiKey });
  }

  return ablyClient;
}

export async function createGiftcodeSubscriberToken(userId) {
  const client = getAblyClient();

  if (!client) {
    throw new Error("ABLY_API_KEY is not configured.");
  }

  return client.auth.createTokenRequest({
    clientId: String(userId),
    capability: {
      [GIFT_CODE_CHANNEL]: ["subscribe"],
      [MINI_BROWSER_CHANNEL]: ["subscribe"],
    },
    ttl: 60 * 60 * 1000,
  });
}

export async function publishGiftcodeUpdate() {
  const client = getAblyClient();

  // Keep the database + polling fallback working when Ably is not configured.
  if (!client) return { published: false, skipped: true };

  await client.channels.get(GIFT_CODE_CHANNEL).publish(
    GIFT_CODE_EVENT,
    { changedAt: new Date().toISOString() }
  );

  return { published: true, skipped: false };
}


export async function createAutomationAdminToken(adminId) {
  const client = getAblyClient();

  if (!client) {
    throw new Error("ABLY_API_KEY is not configured.");
  }

  return client.auth.createTokenRequest({
    clientId: `admin:${String(adminId)}`,
    capability: {
      [AUTOMATION_ALERT_CHANNEL]: ["subscribe"],
    },
    ttl: 60 * 60 * 1000,
  });
}

export async function publishAutomationAlert(payload) {
  const client = getAblyClient();
  if (!client) return { published: false, skipped: true };

  await client.channels.get(AUTOMATION_ALERT_CHANNEL).publish(
    AUTOMATION_ALERT_EVENT,
    payload
  );

  return { published: true, skipped: false };
}


export async function publishMiniBrowserControl(payload) {
  const client = getAblyClient();
  if (!client) return { published: false, skipped: true };

  await client.channels.get(MINI_BROWSER_CHANNEL).publish(
    MINI_BROWSER_EVENT,
    payload
  );

  return { published: true, skipped: false };
}


// Legacy endpoint compatibility: keep the dedicated mini-browser token route valid.
export async function createMiniBrowserSubscriberToken(userId) {
  const client = getAblyClient();
  if (!client) throw new Error("ABLY_API_KEY is not configured.");
  return client.auth.createTokenRequest({
    clientId: String(userId),
    capability: { [MINI_BROWSER_CHANNEL]: ["subscribe"] },
    ttl: 60 * 60 * 1000,
  });
}

// Legacy setting route compatibility. New settings are stored in BrowserControl.
export async function publishMiniBrowserState(enabled, updatedAt = new Date()) {
  return publishMiniBrowserControl({
    enabled: Boolean(enabled),
    updatedAt: new Date(updatedAt).toISOString(),
  });
}
