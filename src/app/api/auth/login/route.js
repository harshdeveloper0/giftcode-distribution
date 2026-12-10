import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";

import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";
import Device from "@/models/Device";
import { createSession } from "@/lib/auth";
import {
  getDeviceToken,
  hashDeviceToken,
  createDeviceForUser,
} from "@/lib/device";

export async function POST(request) {
  try {
    const body = await request.json();

    const phone = String(body.phone || "").trim();
    const password = body.password;

    if (
      !/^[6-9]\d{9}$/.test(phone) ||
      typeof password !== "string" ||
      !password
    ) {
      return NextResponse.json(
        { message: "Invalid phone number or password." },
        { status: 400 }
      );
    }

    await connectDB();

    const user = await User.findOne({ phone }).select("+passwordHash");

    if (!user || !user.isActive) {
      return NextResponse.json(
        { message: "Invalid phone number or password." },
        { status: 401 }
      );
    }

    const isValid = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!isValid) {
      return NextResponse.json(
        { message: "Invalid phone number or password." },
        { status: 401 }
      );
    }

    const deviceToken = await getDeviceToken();

    let device = null;

    if (deviceToken) {
      device = await Device.findOne({
        userId: user._id,
        tokenHash: hashDeviceToken(deviceToken),
      });
    }

    // A blacklisted browser/device must not be silently approved again.
    if (device?.status === "blocked") {
      return NextResponse.json(
        { message: "This device has been blocked by an administrator. Please contact support." },
        { status: 403 }
      );
    }

    // New device: automatically register and approve.
    if (!device) {
      device = await createDeviceForUser({
        userId: user._id,
        request,
        status: "approved",
      });
    } else {
      // Previously pending devices are automatically approved.
      device.status = "approved";
      device.lastSeenAt = new Date();
      device.approvedAt = device.approvedAt || new Date();

      await device.save();
    }

    await createSession(user._id, device._id);

    user.lastLogin = new Date();
    await user.save();

    return NextResponse.json({
      success: true,
      message: "Login successful.",
      user: {
        name: user.name,
        phone: user.phone,
        role: user.role,
      },
      redirectTo:
        user.role === "admin"
          ? "/admin/dashboard"
          : "/giftcode",
    });
  } catch (error) {
    console.error("Login error:", error);

    return NextResponse.json(
      { message: "Something went wrong." },
      { status: 500 }
    );
  }
}