import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth";
import { createAutomationAdminToken } from "@/lib/ably";

export async function GET() {
  try {
    const admin = await getCurrentUser();

    if (!admin || admin.role !== "admin") {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (!process.env.ABLY_API_KEY) {
      return NextResponse.json(
        { message: "Realtime alerts are not configured." },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    const tokenRequest = await createAutomationAdminToken(admin.id);

    return NextResponse.json(tokenRequest, {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch (error) {
    console.error("Admin Ably token error:", error);

    return NextResponse.json(
      { message: "Unable to authorize admin realtime alerts." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
