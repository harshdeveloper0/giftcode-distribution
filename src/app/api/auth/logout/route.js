
import { NextResponse } from "next/server";
import { destroySession } from "@/lib/auth";

export async function POST() {
  try {
    await destroySession();

    return NextResponse.json({
      success: true,
      message: "Logged out successfully.",
      redirectTo: "/login",
    });
  } catch (error) {
    console.error("Logout error:", error);

    return NextResponse.json(
      { message: "Unable to logout. Please try again." },
      { status: 500 }
    );
  }
}
