import { NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import User from "@/models/User";
import Device from "@/models/Device";

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request) {
  try {
    const admin = await getCurrentUser();

    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ message: "Unauthorized." }, { status: 403 });
    }

    await connectDB();

    const { searchParams } = new URL(request.url);

    const search = String(searchParams.get("search") || "")
      .trim()
      .slice(0, 80);

    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page") || "1", 10) || 1,
    );

    const limit = 20;
    const skip = (page - 1) * limit;

    const filter = { role: "user" };

    if (search) {
      const regex = new RegExp(escapeRegex(search), "i");

      filter.$or = [{ name: regex }, { phone: regex }];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select("name phone isActive lastLogin createdAt")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      User.countDocuments(filter),
    ]);

    const onlineSince = new Date(Date.now() - 2 * 60 * 1000);

    const deviceStats = users.length
      ? await Device.aggregate([
          {
            $match: {
              userId: { $in: users.map((user) => user._id) },
              status: "approved",
            },
          },
          {
            $group: {
              _id: "$userId",
              totalDevices: { $sum: 1 },
              onlineDevices: {
                $sum: {
                  $cond: [{ $gte: ["$lastSeenAt", onlineSince] }, 1, 0],
                },
              },
            },
          },
        ])
      : [];

    const statsMap = new Map(
      deviceStats.map((item) => [
        item._id.toString(),
        {
          totalDevices: item.totalDevices,
          onlineDevices: item.onlineDevices,
        },
      ]),
    );

    return NextResponse.json({
      success: true,
      users: users.map((user) => {
        const stats = statsMap.get(user._id.toString());

        return {
          id: user._id.toString(),
          name: user.name,
          phone: user.phone,
          isActive: user.isActive,
          lastLogin: user.lastLogin,
          createdAt: user.createdAt,
          totalDevices: stats?.totalDevices || 0,
          onlineDevices: stats?.onlineDevices || 0,
          onlineDevices: user.isActive ? stats?.onlineDevices || 0 : 0,
        };
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("Admin users GET error:", error);

    return NextResponse.json(
      { message: "Unable to fetch users." },
      { status: 500 },
    );
  }
}
