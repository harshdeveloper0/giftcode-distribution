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
    url: record?.url || "",
    updatedAt: record?.updatedAt || null,
  };
}

function validateBrowserUrl(value) {
  const url = String(value || "").trim();
  if (!url) return { valid: true, value: "" };
  if (url.length > 2048) {
    return { valid: false, message: "URL 2048 characters se chhota hona chahiye." };
  }

  try {
    const parsed = new URL(url);
    const isLocalHost = ["localhost", "127.0.0.1"].includes(parsed.hostname);
    if (parsed.protocol !== "https:" && !(isLocalHost && parsed.protocol === "http:")) {
      return { valid: false, message: "Browser URL HTTPS hona chahiye." };
    }
    return { valid: true, value: parsed.toString() };
  } catch {
    return { valid: false, message: "Valid website URL enter karo." };
  }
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
      return NextResponse.json(
        { message: "Admin access required." },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }

    const body = await request.json();
    await connectDB();

    const existing = await BrowserControl.findOne({ key: CONTROL_KEY }).lean();
    const nextEnabled = typeof body.enabled === "boolean"
      ? body.enabled
      : Boolean(existing?.enabled);
    const rawUrl = Object.prototype.hasOwnProperty.call(body, "url")
      ? body.url
      : existing?.url || "";
    const validated = validateBrowserUrl(rawUrl);

    if (!validated.valid) {
      return NextResponse.json(
        { message: validated.message },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (nextEnabled && !validated.value) {
      return NextResponse.json(
        { message: "Pehle browser ke liye website URL save karo." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const saved = await BrowserControl.findOneAndUpdate(
      { key: CONTROL_KEY },
      {
        $set: {
          enabled: nextEnabled,
          url: validated.value,
          updatedBy: admin.id,
        },
        $setOnInsert: { key: CONTROL_KEY },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();

    const control = serializeControl(saved);
    let realtime = false;

    try {
      const result = await publishMiniBrowserControl(control);
      realtime = Boolean(result?.published);
    } catch (publishError) {
      console.error("Mini browser realtime publish error:", publishError);
    }

    return NextResponse.json(
      {
        ...control,
        realtime,
        message: realtime
          ? "Browser setting saved and connected users ko live update bhej diya."
          : "Setting saved. Realtime unavailable hai; users fallback refresh par update honge.",
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Browser control PATCH error:", error);
    return NextResponse.json(
      { message: "Browser setting save nahi ho payi." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
