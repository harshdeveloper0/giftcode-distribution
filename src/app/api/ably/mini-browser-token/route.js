import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth";
import { createMiniBrowserSubscriberToken } from "@/lib/ably";

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user || !["user", "admin"].includes(user.role)) {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (!process.env.ABLY_API_KEY) {
      return NextResponse.json(
        { message: "Realtime browser control is not configured." },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    const tokenRequest = await createMiniBrowserSubscriberToken(user.id);

    return NextResponse.json(tokenRequest, {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch (error) {
    console.error("Mini-browser Ably token error:", error);
    return NextResponse.json(
      { message: "Unable to authorize mini-browser realtime connection." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
