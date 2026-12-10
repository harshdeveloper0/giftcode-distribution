import mongoose from "mongoose";
import { NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import Device from "@/models/Device";
import Session from "@/models/Session";

export async function PATCH(request, { params }) {
  try {
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ message: "Unauthorized." }, { status: 403 });
    }

    const { deviceId } = await params;
    if (!mongoose.isValidObjectId(deviceId)) {
      return NextResponse.json({ message: "Invalid device ID." }, { status: 400 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
    }

    if (!["block", "unblock"].includes(body?.action)) {
      return NextResponse.json({ message: "Action must be block or unblock." }, { status: 400 });
    }

    await connectDB();

    const device = await Device.findById(deviceId);
    if (!device) {
      return NextResponse.json({ message: "Device not found." }, { status: 404 });
    }

    if (body.action === "block") {
      device.status = "blocked";
      device.blockedAt = new Date();
      await device.save();
      await Session.deleteMany({ deviceId: device._id });
    } else {
      device.status = "approved";
      device.approvedAt = new Date();
      device.blockedAt = null;
      await device.save();
    }

    return NextResponse.json({
      success: true,
      message: body.action === "block"
        ? "Device blocked and its sessions revoked."
        : "Device unblocked. The user must log in again.",
      device: { id: device._id.toString(), status: device.status },
    });
  } catch (error) {
    console.error("Automation device action error:", error);
    return NextResponse.json({ message: "Unable to update device." }, { status: 500 });
  }
}
