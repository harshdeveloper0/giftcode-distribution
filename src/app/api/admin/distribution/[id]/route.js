
import mongoose from "mongoose";
import { NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import Giftcode from "@/models/Giftcode";
import { publishGiftcodeUpdate } from "@/lib/ably";


export async function PATCH(request, { params }) {
  try {
    const admin = await getCurrentUser();

    if (!admin || admin.role !== "admin") {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { message: "Invalid giftcode ID." },
        { status: 400 }
      );
    }

    const body = await request.json();

    if (body.action !== "revoke") {
      return NextResponse.json(
        { message: "Invalid action." },
        { status: 400 }
      );
    }

    await connectDB();

    const giftcode = await Giftcode.findById(id);

    if (!giftcode) {
      return NextResponse.json(
        { message: "Giftcode not found." },
        { status: 404 }
      );
    }

    if (giftcode.status === "revoked") {
      return NextResponse.json({
        success: true,
        message: "Giftcode is already revoked.",
      });
    }

    giftcode.status = "revoked";

    await giftcode.save();

    try {
      await publishGiftcodeUpdate();
    } catch (realtimeError) {
      console.error("Ably revoke notification failed; polling fallback remains active:", realtimeError);
    }

    return NextResponse.json({
      success: true,
      message: "Giftcode revoked successfully.",
    });
  } catch (error) {
    console.error("Revoke giftcode error:", error);

    return NextResponse.json(
      { message: "Unable to revoke giftcode." },
      { status: 500 }
    );
  }
}
