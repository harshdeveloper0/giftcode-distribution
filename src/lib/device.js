
import crypto from "crypto";
import { cookies } from "next/headers";
import { UAParser } from "ua-parser-js";

import Device from "@/models/Device";

export const DEVICE_COOKIE = "giftcode_device";

export function generateDeviceToken() {
  return crypto.randomBytes(32).toString("hex");
}

export function hashDeviceToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function getDeviceToken() {
  const cookieStore = await cookies();
  return cookieStore.get(DEVICE_COOKIE)?.value || null;
}

export async function setDeviceToken(token) {
  const cookieStore = await cookies();

  cookieStore.set(DEVICE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export function getDeviceInfo(userAgent = "") {
  const result = new UAParser(userAgent).getResult();

  const os = result.os.name || "Unknown";
  const browser = result.browser.name || "Unknown";
  const rawType = result.device.type;

  let deviceType = "desktop";

  if (rawType === "tablet") {
    deviceType = "tablet";
  } else if (rawType === "mobile") {
    if (/Android/i.test(os)) {
      deviceType = "android";
    } else if (/iOS/i.test(os)) {
      deviceType = "ios";
    } else {
      deviceType = "other";
    }
  }

  return {
    deviceType,
    os,
    browser,
    deviceModel: result.device.model || "Unknown",
  };
}

export async function createDeviceForUser({
  userId,
  request,
  status = "approved",
}) {
  const token = generateDeviceToken();

  const userAgent = request.headers.get("user-agent") || "";

  const forwardedFor = request.headers
    .get("x-forwarded-for");

  const ipAddress =
    forwardedFor?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "Unknown";

  const info = getDeviceInfo(userAgent);

  const device = await Device.create({
    userId,
    tokenHash: hashDeviceToken(token),
    ...info,
    ipAddress,
    status,
    approvedAt: status === "approved" ? new Date() : null,
  });

  await setDeviceToken(token);

  return device;
}
