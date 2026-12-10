import { NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { publishMiniBrowserControl } from "@/lib/ably";
import BrowserControl from "@/models/BrowserControl";

export const instant = false;

const CONTROL_KEY = "mini-browser";

function serializeControl(record) {
  return {
    enabled: Boolean(record?.enabled),
    updatedAt: record?.updatedAt || null,
  };
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    await connectDB();
    const record = await BrowserControl.findOne({ key: CONTROL_KEY }).lean();

    return NextResponse.json(serializeControl(record), {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch (error) {
    console.error("Browser control GET error:", error);
    return NextResponse.json(
      { message: "Browser status load nahi ho paya." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function PATCH(request) {
  try {
    const admin = await getCurrentUser();
    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ message: "Admin access required." }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }

    const body = await request.json();
    if (typeof body.enabled !== "boolean") {
      return NextResponse.json({ message: "Valid enabled value required." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    }

    await connectDB();
    const saved = await BrowserControl.findOneAndUpdate(
      { key: CONTROL_KEY },
      { $set: { enabled: body.enabled, updatedBy: admin.id }, $setOnInsert: { key: CONTROL_KEY } },
      { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }
    ).lean();

    const control = serializeControl(saved);
    let realtime = false;
    try {
      const result = await publishMiniBrowserControl(control);
      realtime = Boolean(result?.published);
    } catch (publishError) {
      console.error("Mini browser realtime publish error:", publishError);
    }

    return NextResponse.json({
      ...control,
      realtime,
      message: realtime
        ? "Mini Browser status sabhi connected users ko live bhej diya."
        : "Status saved. Users ka page 10 seconds ke andar sync ho jayega.",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Browser control PATCH error:", error);
    return NextResponse.json({ message: "Browser status update nahi ho paya." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
