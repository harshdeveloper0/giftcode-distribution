import { NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { getDeviceToken, hashDeviceToken } from "@/lib/device";
import Device from "@/models/Device";

export async function POST() {
  try {
    await connectDB();

    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401 }
      );
    }

    const token = await getDeviceToken();

    if (!token) {
      return NextResponse.json(
        { message: "Device not found." },
        { status: 401 }
      );
    }

    const device = await Device.findOneAndUpdate(
      {
        userId: user.id,
        tokenHash: hashDeviceToken(token),
        status: "approved",
      },
      {
        $set: {
          lastSeenAt: new Date(),
        },
      },
      { new: true }
    );

    if (!device) {
      return NextResponse.json(
        { message: "Device not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Heartbeat error:", error);

    return NextResponse.json(
      { message: "Heartbeat failed." },
      { status: 500 }
    );
  }
}