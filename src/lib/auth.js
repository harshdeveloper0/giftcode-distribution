
import crypto from "crypto";
import { cookies } from "next/headers";

import { connectDB } from "@/lib/mongodb";
import Session from "@/models/Session";
import Device from "@/models/Device";
import User from "@/models/User";

import {
  DEVICE_COOKIE,
  hashDeviceToken,
} from "@/lib/device";

const COOKIE_NAME = "giftcode_session";
const SESSION_DAYS = 7;

export async function createSession(userId, deviceId) {
  await connectDB();

  const token = crypto.randomBytes(32).toString("hex");

  const expiresAt = new Date(
    Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000
  );

  await Session.create({
    userId,
    deviceId,
    tokenHash: hashToken(token),
    expiresAt,
  });

  const cookieStore = await cookies();

  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function getCurrentUser() {
  await connectDB();

  const cookieStore = await cookies();

  const sessionToken = cookieStore.get(COOKIE_NAME)?.value;
  const deviceToken = cookieStore.get(DEVICE_COOKIE)?.value;

  if (!sessionToken || !deviceToken) {
    return null;
  }

  // Find session
  const session = await Session.findOne({
    tokenHash: hashToken(sessionToken),
    expiresAt: { $gt: new Date() },
  }).select("userId deviceId");

  if (!session || !session.deviceId) {
    return null;
  }

  // Fetch user separately instead of populate()
  const user = await User.findById(session.userId)
    .select("name phone role isActive");

  if (!user || !user.isActive) {
    return null;
  }

  // Verify device
  const device = await Device.findOne({
    _id: session.deviceId,
    userId: user._id,
    tokenHash: hashDeviceToken(deviceToken),
    status: "approved",
  });

  if (!device) {
    return null;
  }

  return {
    id: user._id.toString(),
    name: user.name,
    phone: user.phone,
    role: user.role,
  };
}
export async function destroySession() {
  await connectDB();

  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;

  if (token) {
    await Session.deleteOne({
      tokenHash: hashToken(token),
    });
  }

  cookieStore.delete(COOKIE_NAME);

  // Device cookie intentionally stays.
  // This allows the same device to log in again.
}
