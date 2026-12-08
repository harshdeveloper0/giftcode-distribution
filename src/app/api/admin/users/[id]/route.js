import mongoose from "mongoose";
import { NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import User from "@/models/User";
import Device from "@/models/Device";
import Session from "@/models/Session";

export async function GET(request, { params }) {
  try {
    const admin = await getCurrentUser();

    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ message: "Unauthorized." }, { status: 403 });
    }

    const { id } = await params;

    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { message: "Invalid user ID." },
        { status: 400 },
      );
    }

    await connectDB();

    const user = await User.findOne({
      _id: id,
      role: "user",
    })
      .select("name phone isActive lastLogin createdAt")
      .lean();

    if (!user) {
      return NextResponse.json({ message: "User not found." }, { status: 404 });
    }

    const devices = await Device.find({
      userId: user._id,
    })
      .select(
        "deviceType deviceModel os browser ipAddress status firstLoginAt lastSeenAt",
      )
      .sort({ lastSeenAt: -1 })
      .lean();

    const onlineSince = new Date(Date.now() - 2 * 60 * 1000);

    return NextResponse.json({
      success: true,
      user: {
        id: user._id.toString(),
        name: user.name,
        phone: user.phone,
        isActive: user.isActive,
        lastLogin: user.lastLogin,
        createdAt: user.createdAt,

        devices: devices.map((device) => ({
          id: device._id.toString(),
          deviceType: device.deviceType,
          deviceModel: device.deviceModel,
          os: device.os,
          browser: device.browser,
          ipAddress: device.ipAddress,
          status: device.status,
          firstLoginAt: device.firstLoginAt,
          lastSeenAt: device.lastSeenAt,
          isOnline:
            user.isActive &&
            device.status === "approved" &&
            device.lastSeenAt >= onlineSince,
        })),
      },
    });
  } catch (error) {
    console.error("Admin user details error:", error);

    return NextResponse.json(
      { message: "Unable to fetch user details." },
      { status: 500 },
    );
  }
}

export async function PATCH(request, { params }) {
  try {
    const admin = await getCurrentUser();

    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ message: "Unauthorized." }, { status: 403 });
    }

    const { id } = await params;

    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { message: "Invalid user ID." },
        { status: 400 },
      );
    }

    const body = await request.json();

    if (typeof body.isActive !== "boolean") {
      return NextResponse.json(
        { message: "isActive must be true or false." },
        { status: 400 },
      );
    }

    await connectDB();

    const user = await User.findOne({
      _id: id,
      role: "user",
    });

    if (!user) {
      return NextResponse.json({ message: "User not found." }, { status: 404 });
    }

    user.isActive = body.isActive;
    await user.save();

    if (!body.isActive) {
      // Immediately revoke all existing sessions for this user.
      await Session.deleteMany({
        userId: user._id,
      });
    }

    return NextResponse.json({
      success: true,
      message: body.isActive
        ? "User account activated."
        : "User account deactivated and sessions revoked.",
      user: {
        id: user._id.toString(),
        isActive: user.isActive,
      },
    });
  } catch (error) {
    console.error("Admin user PATCH error:", error);

    return NextResponse.json(
      { message: "Unable to update user." },
      { status: 500 },
    );
  }
}
