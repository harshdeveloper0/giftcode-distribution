import { NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import Device from "@/models/Device";

export async function GET() {
  try {
    const admin = await getCurrentUser();

    if (!admin || admin.role !== "admin") {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 403 }
      );
    }

    await connectDB();

    const onlineSince = new Date(Date.now() - 2 * 60 * 1000);

    const devices = await Device.find({
      status: "approved",
      lastSeenAt: { $gte: onlineSince },
    })
      .populate("userId", "name phone")
      .sort({ lastSeenAt: -1 })
      .lean();

    return NextResponse.json({
      success: true,
      devices: devices
        .filter((device) => device.userId)
        .map((device) => ({
          id: device._id.toString(),

          user: {
            name: device.userId.name,
            phone: device.userId.phone,
          },

          deviceType: device.deviceType,
          deviceModel: device.deviceModel,
          os: device.os,
          browser: device.browser,
          ipAddress: device.ipAddress,

          firstLoginAt: device.firstLoginAt,
          lastSeenAt: device.lastSeenAt,
        })),
    });
  } catch (error) {
    console.error("Online devices error:", error);

    return NextResponse.json(
      { message: "Unable to fetch online devices." },
      { status: 500 }
    );
  }
}