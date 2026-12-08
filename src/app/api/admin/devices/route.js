import { NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import Device from "@/models/Device";
import User from "@/models/User";

export async function GET() {
  try {
    const admin = await getCurrentUser();

    if (!admin || admin.role !== "admin") {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }

    await connectDB();

    // A client sends a heartbeat every 30 seconds. A 90-second window
    // tolerates temporary background-tab throttling and network jitter.
    const onlineSince = new Date(Date.now() - 90 * 1000);

    const records = await Device.find({
      status: "approved",
      lastSeenAt: { $gte: onlineSince },
    })
      .sort({ lastSeenAt: -1 })
      .lean();

    const userIds = [...new Set(records.map((item) => String(item.userId)))];
    const users = userIds.length
      ? await User.find({ _id: { $in: userIds }, isActive: true })
          .select("name phone")
          .lean()
      : [];

    const userMap = new Map(
      users.map((user) => [String(user._id), user])
    );

    const devices = records
      .map((device) => {
        const user = userMap.get(String(device.userId));
        if (!user) return null;

        return {
          id: String(device._id),
          user: { name: user.name, phone: user.phone },
          deviceType: device.deviceType || "other",
          deviceModel: device.deviceModel || "Unknown device",
          os: device.os || "Unknown",
          browser: device.browser || "Unknown",
          ipAddress: device.ipAddress || "Unknown",
          firstLoginAt: device.firstLoginAt || null,
          lastSeenAt: device.lastSeenAt || null,
          isOnline: true,
        };
      })
      .filter(Boolean);

    return NextResponse.json(
      { success: true, devices },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Online devices error:", error);

    return NextResponse.json(
      { message: "Unable to fetch online devices." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
