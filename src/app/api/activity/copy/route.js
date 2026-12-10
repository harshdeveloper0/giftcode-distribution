import mongoose from "mongoose";
import { NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { getDeviceToken, hashDeviceToken } from "@/lib/device";
import Device from "@/models/Device";
import Giftcode from "@/models/Giftcode";
import UserActivity from "@/models/UserActivity";
import { publishAutomationAlert } from "@/lib/ably";

function json(data, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function getTimingStats(values) {
  if (values.length < 2) return { mean: 0, coefficient: 1 };

  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  if (!mean) return { mean: 0, coefficient: 1 };

  const variance =
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
    values.length;

  return {
    mean,
    coefficient: Math.sqrt(variance) / mean,
  };
}

export async function POST(request) {
  try {
    const user = await getCurrentUser();

    if (!user || user.role !== "user") {
      return json({ message: "Unauthorized." }, 401);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ message: "Invalid request body." }, 400);
    }

    const giftcodeId = String(body?.giftcodeId || "");
    if (!mongoose.isValidObjectId(giftcodeId)) {
      return json({ message: "Invalid giftcode reference." }, 400);
    }

    const rawInterval = body?.clientIntervalMs;
    const clientIntervalMs =
      rawInterval === null || rawInterval === undefined
        ? null
        : Number.isFinite(Number(rawInterval)) &&
            Number(rawInterval) >= 0 &&
            Number(rawInterval) <= 86400000
          ? Math.round(Number(rawInterval))
          : null;

    await connectDB();

    const deviceToken = await getDeviceToken();
    if (!deviceToken) {
      return json({ message: "Device verification failed." }, 401);
    }

    const device = await Device.findOne({
      userId: user.id,
      tokenHash: hashDeviceToken(deviceToken),
      status: "approved",
    }).select("_id deviceType deviceModel os browser");

    if (!device) {
      return json({ message: "Approved device not found." }, 403);
    }

    const giftcode = await Giftcode.findOne({
      _id: giftcodeId,
      status: "broadcasted",
      broadcastAt: { $lte: new Date() },
    }).select("_id broadcastAt deliveryConfig").lean();

    if (!giftcode) {
      return json({ message: "Giftcode is no longer available." }, 404);
    }

    // Do not accept fabricated activity for codes this account/device could not yet see.
    const config = giftcode.deliveryConfig;
    if (config) {
      const selectedUser = (config.selectedUserIds || []).some(
        (id) => String(id) === String(user.id)
      );
      let allowed = false;
      let delayMs = 0;

      if (config.mode === "all") {
        allowed = true;
        if (selectedUser) {
          delayMs = config.selectedUsersDelayMs || 0;
        } else if (device.deviceType === "android") {
          delayMs = config.androidDelayMs || 0;
        } else if (device.deviceType === "desktop") {
          delayMs = config.desktopDelayMs || 0;
        } else {
          delayMs = config.otherDelayMs || 0;
        }
      } else if (config.mode === "android") {
        allowed = device.deviceType === "android";
        delayMs = config.androidDelayMs || 0;
      } else if (config.mode === "desktop") {
        allowed = device.deviceType === "desktop";
        delayMs = config.desktopDelayMs || 0;
      } else if (config.mode === "selectedUsers") {
        allowed = selectedUser;
        delayMs = config.selectedOnlyDelayMs || 0;
      }

      const availableAt = new Date(giftcode.broadcastAt).getTime() + delayMs;
      if (!allowed || availableAt > Date.now()) {
        return json({ message: "This giftcode is not available to this device." }, 403);
      }
    }

    const event = await UserActivity.create({
      userId: user.id,
      deviceId: device._id,
      giftcodeId: giftcode._id,
      action: "copy",
      clientIntervalMs,
    });

    const now = new Date();
    const tenSecondsAgo = new Date(now.getTime() - 10 * 1000);
    const sixtySecondsAgo = new Date(now.getTime() - 60 * 1000);

    const [copyEvents10s, copyEvents60s, timingEvents] = await Promise.all([
      UserActivity.countDocuments({
        deviceId: device._id,
        action: "copy",
        createdAt: { $gte: tenSecondsAgo },
      }),
      UserActivity.countDocuments({
        deviceId: device._id,
        action: "copy",
        createdAt: { $gte: sixtySecondsAgo },
      }),
      UserActivity.find({
        deviceId: device._id,
        action: "copy",
        createdAt: { $gte: sixtySecondsAgo },
        clientIntervalMs: { $ne: null },
      })
        .sort({ createdAt: -1 })
        .limit(12)
        .select("clientIntervalMs")
        .lean(),
    ]);

    const intervals = timingEvents
      .map((item) => item.clientIntervalMs)
      .filter((value) => Number.isFinite(value) && value >= 0);

    const fastIntervals = intervals.filter((value) => value <= 120).length;
    const timingStats = getTimingStats(intervals);
    const machineLikeTiming =
      intervals.length >= 8 &&
      timingStats.mean >= 100 &&
      timingStats.mean <= 2500 &&
      timingStats.coefficient <= 0.06;

    let riskScore = 0;
    const riskReasons = [];

    if (copyEvents10s >= 10) {
      riskScore += 40;
      riskReasons.push(`High copy burst: ${copyEvents10s} copies in 10 seconds.`);
    }

    if (copyEvents60s >= 25) {
      riskScore += 25;
      riskReasons.push(`High copy volume: ${copyEvents60s} copies in 60 seconds.`);
    }

    if (fastIntervals >= 4) {
      riskScore += 25;
      riskReasons.push("Several copy actions were less than or equal to 120 ms apart.");
    }

    if (machineLikeTiming) {
      riskScore += 40;
      riskReasons.push("Repeated copy intervals were unusually consistent.");
    }

    riskScore = Math.min(100, riskScore);
    const flagged = riskScore >= 60;

    await UserActivity.updateOne(
      { _id: event._id },
      {
        $set: {
          riskScore,
          riskReasons,
          flagged,
        },
      }
    );

    if (flagged) {
      const alertCooldownStart = new Date(Date.now() - 5 * 60 * 1000);
      const alertWasSentRecently = await UserActivity.exists({
        deviceId: device._id,
        _id: { $ne: event._id },
        flagged: true,
        createdAt: { $gte: alertCooldownStart },
      });

      if (!alertWasSentRecently) {
        try {
          await publishAutomationAlert({
            deviceId: String(device._id),
            userName: user.name || "User",
            phone: user.phone || "",
            deviceType: device.deviceType || "other",
            deviceModel: device.deviceModel || "Unknown device",
            riskScore,
            reasons: riskReasons,
            detectedAt: new Date().toISOString(),
          });
        } catch (ablyError) {
          // The event is safely stored in MongoDB; admin polling remains a fallback.
          console.warn("Automation alert publish failed:", ablyError);
        }
      }
    }

    return json({
      success: true,
      riskScore,
      flagged,
      message: flagged ? "Activity marked for admin review." : "Activity recorded.",
    }, 201);
  } catch (error) {
    console.error("Copy activity tracking error:", error);
    return json({ message: "Unable to record copy activity." }, 500);
  }
}
