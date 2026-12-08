import { NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import User from "@/models/User";
import Device from "@/models/Device";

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

    const users = await User.find({
      role: "user",
      isActive: true,
    })
      .select("name phone")
      .sort({ createdAt: -1 })
      .limit(5000)
      .lean();

    const userIds = users.map((user) => user._id);

    const deviceRecords = userIds.length
      ? await Device.find({ userId: { $in: userIds } })
          .select("userId deviceType deviceModel os browser status lastSeenAt")
          .sort({ lastSeenAt: -1 })
          .lean()
      : [];

    const devicesByUser = new Map();

    for (const device of deviceRecords) {
      const key = String(device.userId);
      const list = devicesByUser.get(key) || [];

      list.push({
        id: String(device._id),
        deviceType: device.deviceType || "other",
        deviceModel: device.deviceModel || "Unknown device",
        os: device.os || "Unknown",
        browser: device.browser || "Unknown",
        status: device.status || "unknown",
        lastSeenAt: device.lastSeenAt || null,
      });

      devicesByUser.set(key, list);
    }

    const result = users.map((user) => {
      const devices = devicesByUser.get(String(user._id)) || [];

      return {
        id: String(user._id),
        name: user.name,
        phone: user.phone,
        deviceCount: devices.length,
        devices,
      };
    });

    return NextResponse.json(
      { success: true, users: result },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Distribution targets GET error:", error);

    return NextResponse.json(
      { message: "Unable to load users and devices." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
