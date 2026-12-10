import { NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import Device from "@/models/Device";
import User from "@/models/User";
import UserActivity from "@/models/UserActivity";
import Giftcode from "@/models/Giftcode";

function json(data, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET() {
  try {
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return json({ message: "Unauthorized." }, 403);
    }

    await connectDB();

    const now = new Date();
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const tenMinutesAgo = new Date(now.getTime() - 10 * 60 * 1000);

    const [totalCopyEvents, groupedEvents, flaggedSnapshots, recentEventRecords] = await Promise.all([
      UserActivity.countDocuments({
        action: "copy",
        createdAt: { $gte: dayAgo },
      }),
      UserActivity.aggregate([
        {
          $match: {
            action: "copy",
            createdAt: { $gte: dayAgo },
          },
        },
        { $sort: { createdAt: -1 } },
        {
          $group: {
            _id: "$deviceId",
            copyCount24h: { $sum: 1 },
            copyCount10m: {
              $sum: {
                $cond: [{ $gte: ["$createdAt", tenMinutesAgo] }, 1, 0],
              },
            },
            lastCopyAt: { $first: "$createdAt" },
            maxRiskScore: { $max: "$riskScore" },
          },
        },
        { $sort: { maxRiskScore: -1, lastCopyAt: -1 } },
        { $limit: 500 },
      ]),
      UserActivity.find({
        action: "copy",
        flagged: true,
        createdAt: { $gte: dayAgo },
      })
        .sort({ riskScore: -1, createdAt: -1 })
        .limit(500)
        .select("deviceId riskScore riskReasons createdAt")
        .lean(),
      UserActivity.find({
        action: "copy",
        createdAt: { $gte: dayAgo },
      })
        .sort({ createdAt: -1 })
        .limit(50)
        .select("userId deviceId giftcodeId riskScore flagged createdAt")
        .lean(),
    ]);

    const deviceIds = [
      ...new Set([
        ...groupedEvents.map((item) => String(item._id)),
        ...recentEventRecords.map((item) => String(item.deviceId)),
      ].filter(Boolean)),
    ];
    const [activityRecords, blockedRecords] = await Promise.all([
      deviceIds.length
        ? Device.find({ _id: { $in: deviceIds } })
            .select("userId deviceType deviceModel os browser status lastSeenAt blockedAt")
            .lean()
        : [],
      Device.find({ status: "blocked" })
        .sort({ blockedAt: -1 })
        .limit(100)
        .select("userId deviceType deviceModel os browser status lastSeenAt blockedAt")
        .lean(),
    ]);

    const allDeviceMap = new Map();
    for (const device of [...activityRecords, ...blockedRecords]) {
      allDeviceMap.set(String(device._id), device);
    }

    const allDevices = [...allDeviceMap.values()];
    const userIds = [...new Set(allDevices.map((item) => String(item.userId)))];
    const users = userIds.length
      ? await User.find({ _id: { $in: userIds } })
          .select("name phone role isActive")
          .lean()
      : [];

    const userMap = new Map(users.map((item) => [String(item._id), item]));
    const deviceMap = allDeviceMap;
    const eventMap = new Map(groupedEvents.map((item) => [String(item._id), item]));
    const giftcodeIds = [...new Set(recentEventRecords.map((item) => String(item.giftcodeId)))];
    const giftcodes = giftcodeIds.length
      ? await Giftcode.find({ _id: { $in: giftcodeIds } }).select("game").lean()
      : [];
    const gameMap = new Map(giftcodes.map((item) => [String(item._id), item.game]));
    const reasonMap = new Map();

    for (const item of flaggedSnapshots) {
      const key = String(item.deviceId);
      if (!reasonMap.has(key)) {
        reasonMap.set(key, {
          riskScore: item.riskScore || 0,
          reasons: item.riskReasons || [],
          flaggedAt: item.createdAt,
        });
      }
    }

    const activityDevices = allDevices
      .map((device) => {
        const user = userMap.get(String(device.userId));
        if (!user || user.role !== "user") return null;

        const activity = eventMap.get(String(device._id));
        const alert = reasonMap.get(String(device._id));
        const riskScore = Math.max(
          activity?.maxRiskScore || 0,
          alert?.riskScore || 0
        );

        // Include all blocked devices in the Blocked filter even after activity ages out.
        if (!activity && device.status !== "blocked") return null;

        return {
          id: String(device._id),
          user: {
            id: String(user._id),
            name: user.name,
            phone: user.phone,
            isActive: user.isActive,
          },
          device: {
            deviceType: device.deviceType || "other",
            deviceModel: device.deviceModel || "Unknown device",
            os: device.os || "Unknown",
            browser: device.browser || "Unknown",
            status: device.status || "unknown",
            lastSeenAt: device.lastSeenAt || null,
            blockedAt: device.blockedAt || null,
          },
          copyCount24h: activity?.copyCount24h || 0,
          copyCount10m: activity?.copyCount10m || 0,
          lastCopyAt: activity?.lastCopyAt || null,
          riskScore,
          flagged: riskScore >= 60,
          riskReasons: alert?.reasons || [],
          flaggedAt: alert?.flaggedAt || null,
        };
      })
      .filter(Boolean)
      .sort((a, b) => {
        if (a.device.status === "blocked" && b.device.status !== "blocked") return -1;
        if (a.device.status !== "blocked" && b.device.status === "blocked") return 1;
        if (b.riskScore !== a.riskScore) return b.riskScore - a.riskScore;
        return new Date(b.lastCopyAt || 0) - new Date(a.lastCopyAt || 0);
      });

    const flaggedDevices = activityDevices.filter(
      (item) => item.flagged && item.device.status !== "blocked"
    ).length;
    const blockedDevices = activityDevices.filter(
      (item) => item.device.status === "blocked"
    ).length;

    const recentEvents = recentEventRecords
      .map((event) => {
        const user = userMap.get(String(event.userId));
        const device = deviceMap.get(String(event.deviceId));
        if (!user || !device) return null;

        return {
          id: String(event._id),
          userName: user.name,
          phone: user.phone,
          game: gameMap.get(String(event.giftcodeId)) || "Giftcode",
          deviceType: device.deviceType || "other",
          deviceModel: device.deviceModel || "Unknown device",
          at: event.createdAt,
          riskScore: event.riskScore || 0,
          flagged: Boolean(event.flagged),
        };
      })
      .filter(Boolean);

    return json({
      success: true,
      summary: {
        totalCopyEvents,
        monitoredDevices: groupedEvents.length,
        flaggedDevices,
        blockedDevices,
      },
      devices: activityDevices,
      recentEvents,
      generatedAt: now,
    });
  } catch (error) {
    console.error("Automation monitor GET error:", error);
    return json({ message: "Unable to load automation activity." }, 500);
  }
}
