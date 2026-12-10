import { NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { publishMiniBrowserState } from "@/lib/ably";
import MiniBrowserSetting from "@/models/MiniBrowserSetting";

function json(data, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

export async function GET() {
  try {
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return json({ message: "Unauthorized." }, 403);
    }

    await connectDB();
    const setting = await MiniBrowserSetting.findById("mini-browser").lean();

    return json({
      enabled: Boolean(setting?.enabled),
      updatedAt: setting?.updatedAt || null,
      realtimeConfigured: Boolean(process.env.ABLY_API_KEY),
    });
  } catch (error) {
    console.error("Admin mini-browser status error:", error);
    return json({ message: "Unable to load mini-browser status." }, 500);
  }
}

export async function POST(request) {
  try {
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return json({ message: "Unauthorized." }, 403);
    }

    const body = await request.json();
    if (typeof body.enabled !== "boolean") {
      return json({ message: "A valid enabled value is required." }, 400);
    }

    await connectDB();

    const setting = await MiniBrowserSetting.findOneAndUpdate(
      { _id: "mini-browser" },
      {
        $set: {
          enabled: body.enabled,
          updatedBy: admin.id,
        },
      },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      }
    ).lean();

    let realtimePublished = false;
    let realtimeError = "";

    try {
      const result = await publishMiniBrowserState(
        setting.enabled,
        setting.updatedAt || new Date()
      );
      realtimePublished = Boolean(result.published);
    } catch (error) {
      console.error("Mini-browser realtime publish error:", error);
      realtimeError = "Realtime event could not be sent. Users will receive the update through fallback refresh.";
    }

    return json({
      success: true,
      enabled: Boolean(setting.enabled),
      updatedAt: setting.updatedAt || new Date(),
      realtimePublished,
      message: setting.enabled
        ? "Mini Browser enabled for users."
        : "Mini Browser disabled for users.",
      ...(realtimeError ? { warning: realtimeError } : {}),
    });
  } catch (error) {
    console.error("Admin mini-browser update error:", error);
    return json({ message: "Unable to update mini-browser status." }, 500);
  }
}
