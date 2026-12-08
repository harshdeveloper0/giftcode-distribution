
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";

import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";
import { createSession } from "@/lib/auth";
import { createDeviceForUser } from "@/lib/device";

export async function POST(request) {
  try {
    const body = await request.json();

    const name = String(body.name || "").trim();
    const phone = String(body.phone || "").trim();
    const password = body.password;
    const confirmPassword = body.confirmPassword;

    if (name.length < 2 || name.length > 60) {
      return NextResponse.json(
        { message: "Enter a valid name." },
        { status: 400 }
      );
    }

    if (!/^[6-9]\d{9}$/.test(phone)) {
      return NextResponse.json(
        { message: "Invalid mobile number." },
        { status: 400 }
      );
    }

    if (
      typeof password !== "string" ||
      password.length < 10 ||
      password.length > 128
    ) {
      return NextResponse.json(
        { message: "Password must be 10-128 characters." },
        { status: 400 }
      );
    }

    if (password !== confirmPassword) {
      return NextResponse.json(
        { message: "Passwords do not match." },
        { status: 400 }
      );
    }

    await connectDB();

    const existingUser = await User.findOne({ phone });

    if (existingUser) {
      return NextResponse.json(
        { message: "Mobile number already registered." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
      name,
      phone,
      passwordHash,
      role: "user",
      isActive: true,
    });

    // First device is automatically approved.
    const device = await createDeviceForUser({
      userId: user._id,
      request,
      status: "approved",
    });

    await createSession(user._id, device._id);

    return NextResponse.json(
      {
        success: true,
        message: "Registration successful.",
        redirectTo: "/giftcode",
      },
      { status: 201 }
    );
  } catch (error) {
    if (error.code === 11000) {
      return NextResponse.json(
        { message: "Mobile number already registered." },
        { status: 409 }
      );
    }

    console.error("Registration error:", error);

    return NextResponse.json(
      { message: "Registration failed." },
      { status: 500 }
    );
  }
}
