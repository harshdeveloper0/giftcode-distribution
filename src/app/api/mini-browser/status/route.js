import { NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import MiniBrowserSetting from "@/models/MiniBrowserSetting";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || !["user", "admin"].includes(user.role)) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    await connectDB();
    const setting = await MiniBrowserSetting.findById("mini-browser").lean();

    return NextResponse.json(
      {
        enabled: Boolean(setting?.enabled),
        updatedAt: setting?.updatedAt || null,
      },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("Mini-browser status error:", error);
    return NextResponse.json(
      { message: "Unable to load mini-browser status." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
