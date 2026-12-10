
import { NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import {
  getDeviceToken,
  hashDeviceToken,
} from "@/lib/device";

import Device from "@/models/Device";
import Giftcode from "@/models/Giftcode";

export async function GET(request) {
  try {
    const user = await getCurrentUser();

    if (!user || user.role !== "user") {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 }
      );
    }

    await connectDB();

    const token = await getDeviceToken();

    if (!token) {
      return NextResponse.json(
        { message: "Device verification failed." },
        { status: 401 }
      );
    }

    const device = await Device.findOne({
      userId: user.id,
      tokenHash: hashDeviceToken(token),
      status: "approved",
    }).select("deviceType");

    if (!device) {
      return NextResponse.json(
        { message: "Device not found." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const game = String(
      searchParams.get("game") || ""
    ).trim().slice(0, 60);

    const filter = {
      status: "broadcasted",
      broadcastAt: { $lte: new Date() },
    };

    if (game) {
      filter.gameKey = game.toLowerCase();
    }

    // Fetch recent codes, then resolve the rules for this user/device.
    const items = await Giftcode.find(filter)
      .select(
        "game code note broadcastAt deliveryConfig"
      )
      .sort({ broadcastAt: -1 })
      .limit(500)
      .lean();

    const now = Date.now();
    const availableCodes = [];
    let nextAvailableAt = null;

    for (const item of items) {
      const config = item.deliveryConfig;

      // Legacy records without deliveryConfig remain available to all.
      if (!config) {
        availableCodes.push({
          id: item._id.toString(),
          game: item.game,
          code: item.code,
          note: item.note,
          broadcastAt: item.broadcastAt,
          availableAt: item.broadcastAt,
          deliveryDelayMs: 0,
        });

        continue;
      }

      const selectedUser = (
        config.selectedUserIds || []
      ).some(
        (id) => id.toString() === user.id
      );

      let allowed = false;
      let delayMs = 0;

      if (config.mode === "all") {
        allowed = true;

        // Selected users get priority override.
        if (selectedUser) {
          delayMs = config.selectedUsersDelayMs || 0;
        } else if (device.deviceType === "android") {
          delayMs = config.androidDelayMs || 0;
        } else if (device.deviceType === "desktop") {
          delayMs = config.desktopDelayMs || 0;
        } else {
          delayMs = config.otherDelayMs || 0;
        }
      }

      if (config.mode === "android") {
        allowed = device.deviceType === "android";
        delayMs = config.androidDelayMs || 0;
      }

      if (config.mode === "desktop") {
        allowed = device.deviceType === "desktop";
        delayMs = config.desktopDelayMs || 0;
      }

      if (config.mode === "selectedUsers") {
        allowed = selectedUser;
        delayMs = config.selectedOnlyDelayMs || 0;
      }

      if (!allowed) continue;

      const availableAt =
        new Date(item.broadcastAt).getTime() + delayMs;

      if (availableAt > now) {
        if (nextAvailableAt === null || availableAt < nextAvailableAt) {
          nextAvailableAt = availableAt;
        }
        continue;
      }

      availableCodes.push({
        id: item._id.toString(),
        game: item.game,
        code: item.code,
        note: item.note,
        broadcastAt: item.broadcastAt,
        availableAt: new Date(availableAt),
        deliveryDelayMs: delayMs,
      });
    }

    return NextResponse.json(
      {
        success: true,
        deviceType: device.deviceType,
        codes: availableCodes,
        nextAvailableAt: nextAvailableAt ? new Date(nextAvailableAt) : null,
      },
      {
        headers: {
          "Cache-Control": "private, no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("User giftcodes GET error:", error);

    return NextResponse.json(
      { message: "Unable to fetch giftcodes." },
      { status: 500 }
    );
  }
}
