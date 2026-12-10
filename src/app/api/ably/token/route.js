import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth";
import { createGiftcodeSubscriberToken } from "@/lib/ably";


export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user || user.role !== "user") {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (!process.env.ABLY_API_KEY) {
      return NextResponse.json(
        { message: "Realtime notifications are not configured." },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    const tokenRequest = await createGiftcodeSubscriberToken(user.id);

    return NextResponse.json(tokenRequest, {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch (error) {
    console.error("Ably token route error:", error);

    return NextResponse.json(
      { message: "Unable to authorize realtime connection." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
