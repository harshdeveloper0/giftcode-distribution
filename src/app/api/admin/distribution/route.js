
import mongoose from "mongoose";
import { NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";

import Game from "@/models/Game";
import Giftcode from "@/models/Giftcode";
import User from "@/models/User";
import { publishGiftcodeUpdate } from "@/lib/ably";

export const instant = false;

const VALID_MODES = [
  "all",
  "android",
  "desktop",
  "selectedUsers",
];

const MAX_DELAY_SECONDS = 86400;
const MAX_SELECTED_USERS = 1000;

function json(data, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Input is in seconds; database stores milliseconds.
function getDelay(value, label) {
  const seconds = Number(value ?? 0);

  if (
    !Number.isSafeInteger(seconds) ||
    seconds < 0 ||
    seconds > MAX_DELAY_SECONDS
  ) {
    throw new Error(
      `${label} must be between 0 and 86400 seconds.`
    );
  }

  return seconds * 1000;
}

// GET: Distribution history
export async function GET(request) {
  try {
    const admin = await getCurrentUser();

    if (!admin || admin.role !== "admin") {
      return json({ message: "Unauthorized." }, 403);
    }

    await connectDB();

    const { searchParams } = new URL(request.url);

    const rawPage = Number.parseInt(
      searchParams.get("page") || "1",
      10
    );

    const page =
      Number.isSafeInteger(rawPage) && rawPage > 0
        ? Math.min(rawPage, 1000000)
        : 1;

    const limit = 20;

    const search = String(
      searchParams.get("search") || ""
    )
      .trim()
      .slice(0, 80);

    const status = searchParams.get("status");

    const filter = {};

    if (["broadcasted", "revoked"].includes(status)) {
      filter.status = status;
    }

    if (search) {
      const regex = new RegExp(
        escapeRegex(search),
        "i"
      );

      filter.$or = [
        { game: regex },
        { code: regex },
      ];
    }

    const [
      codes,
      total,
      totalBroadcasted,
      totalRevoked,
    ] = await Promise.all([
      Giftcode.find(filter)
        .sort({ broadcastAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      Giftcode.countDocuments(filter),

      Giftcode.countDocuments({
        status: "broadcasted",
      }),

      Giftcode.countDocuments({
        status: "revoked",
      }),
    ]);

    return json({
      success: true,

      statistics: {
        totalBroadcasted,
        totalRevoked,
      },

      codes: codes.map((item) => ({
        id: item._id.toString(),
        game: item.game,
        code: item.code,
        note: item.note || "",
        status: item.status,
        broadcastAt: item.broadcastAt,

        deliveryConfig: item.deliveryConfig
          ? {
              mode: item.deliveryConfig.mode,

              androidDelayMs:
                item.deliveryConfig.androidDelayMs || 0,

              desktopDelayMs:
                item.deliveryConfig.desktopDelayMs || 0,

              otherDelayMs:
                item.deliveryConfig.otherDelayMs || 0,

              selectedUserIds: (
                item.deliveryConfig.selectedUserIds || []
              ).map((id) => id.toString()),

              selectedUsersDelayMs:
                item.deliveryConfig.selectedUsersDelayMs || 0,

              selectedOnlyDelayMs:
                item.deliveryConfig.selectedOnlyDelayMs || 0,
            }
          : null,
      })),

      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(
          1,
          Math.ceil(total / limit)
        ),
      },
    });
  } catch (error) {
    console.error("Distribution GET error:", error);

    return json(
      { message: "Unable to fetch distribution history." },
      500
    );
  }
}

// POST: Publish a new giftcode
export async function POST(request) {
  try {
    const admin = await getCurrentUser();

    if (!admin || admin.role !== "admin") {
      return json({ message: "Unauthorized." }, 403);
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return json(
        { message: "Invalid JSON request body." },
        400
      );
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return json(
        { message: "Invalid request body." },
        400
      );
    }

    const game = String(body.game || "")
      .trim()
      .replace(/\s+/g, " ");

    const code = String(body.code || "").trim();

    const note = String(body.note || "").trim();

    // Validate game
    if (game.length < 2 || game.length > 60) {
      return json(
        { message: "Select a valid game." },
        400
      );
    }

    // Validate giftcode
    if (code.length < 2 || code.length > 250) {
      return json(
        { message: "Giftcode must be 2-250 characters." },
        400
      );
    }

    if (note.length > 250) {
      return json(
        { message: "Note cannot exceed 250 characters." },
        400
      );
    }

    // Validate delivery configuration
    const config = body.deliveryConfig;

    if (
      !config ||
      typeof config !== "object" ||
      Array.isArray(config) ||
      !VALID_MODES.includes(config.mode)
    ) {
      return json(
        { message: "Please select a valid delivery option." },
        400
      );
    }

    // Validate selected users
    const selectedUserIds = config.selectedUserIds ?? [];

    if (
      !Array.isArray(selectedUserIds) ||
      selectedUserIds.length > MAX_SELECTED_USERS
    ) {
      return json(
        {
          message: `You can select up to ${MAX_SELECTED_USERS} users.`,
        },
        400
      );
    }

    if (
      selectedUserIds.some(
        (id) =>
          typeof id !== "string" ||
          !mongoose.isValidObjectId(id)
      )
    ) {
      return json(
        { message: "One or more selected user IDs are invalid." },
        400
      );
    }

    const uniqueUserIds = [
      ...new Set(selectedUserIds),
    ];

    if (
      uniqueUserIds.length !== selectedUserIds.length
    ) {
      return json(
        { message: "Duplicate users were selected." },
        400
      );
    }

    // Selected-only mode requires at least one user.
    if (
      config.mode === "selectedUsers" &&
      uniqueUserIds.length === 0
    ) {
      return json(
        { message: "Please select at least one user." },
        400
      );
    }

    // Selected user exceptions are only allowed in Everyone mode.
    if (
      config.mode !== "all" &&
      config.mode !== "selectedUsers" &&
      uniqueUserIds.length > 0
    ) {
      return json(
        {
          message: "Selected user exceptions are only available in Everyone mode.",
        },
        400
      );
    }

    await connectDB();

    // Validate delivery delays.
    let androidDelayMs;
    let desktopDelayMs;
    let otherDelayMs;
    let selectedUsersDelayMs;
    let selectedOnlyDelayMs;

    try {
      androidDelayMs =
        config.mode === "all" ||
        config.mode === "android"
          ? getDelay(
              config.androidDelaySeconds,
              "Android delay"
            )
          : 0;

      desktopDelayMs =
        config.mode === "all" ||
        config.mode === "desktop"
          ? getDelay(
              config.desktopDelaySeconds,
              "Desktop delay"
            )
          : 0;

      otherDelayMs =
        config.mode === "all"
          ? getDelay(
              config.otherDelaySeconds,
              "Other device delay"
            )
          : 0;

      selectedUsersDelayMs =
        config.mode === "all" && uniqueUserIds.length > 0
          ? getDelay(
              config.selectedUsersDelaySeconds,
              "Selected user delay"
            )
          : 0;

      selectedOnlyDelayMs =
        config.mode === "selectedUsers"
          ? getDelay(
              config.selectedOnlyDelaySeconds,
              "Selected users delay"
            )
          : 0;
    } catch (error) {
      return json(
        { message: error.message },
        400
      );
    }

    // Verify selected users are active normal users.
    if (uniqueUserIds.length > 0) {
      const validCount = await User.countDocuments({
        _id: { $in: uniqueUserIds },
        role: "user",
        isActive: true,
      });

      if (validCount !== uniqueUserIds.length) {
        return json(
          {
            message:
              "One or more selected users are inactive or unavailable.",
          },
          400
        );
      }
    }

    // Verify selected game.
    const gameRecord = await Game.findOne({
      gameKey: game.toLowerCase(),
      isActive: true,
    });

    if (!gameRecord) {
      return json(
        { message: "Please select an existing game." },
        400
      );
    }

    // Save normalized delivery configuration.
    const deliveryConfig = {
      mode: config.mode,

      androidDelayMs,
      desktopDelayMs,
      otherDelayMs,

      selectedUserIds: uniqueUserIds,

      selectedUsersDelayMs,
      selectedOnlyDelayMs,
    };

    const broadcastAt = new Date();

    const giftcode = await Giftcode.create({
      game: gameRecord.name,
      gameKey: gameRecord.gameKey,

      code,
      codeKey: code.toUpperCase(),

      note,

      deliveryConfig,

      status: "broadcasted",
      broadcastAt,

      createdBy: admin.id,
    });

    // Realtime message contains no giftcode itself. Users refetch the API,
    // which continues to enforce device targeting and delivery delays.
    try {
      await publishGiftcodeUpdate();
    } catch (realtimeError) {
      console.error("Ably publish failed; polling fallback remains active:", realtimeError);
    }

    return json(
      {
        success: true,
        message: "Giftcode published successfully.",

        giftcode: {
          id: giftcode._id.toString(),
          game: giftcode.game,
          code: giftcode.code,
          note: giftcode.note,
          status: giftcode.status,
          broadcastAt: giftcode.broadcastAt,
          deliveryConfig: {
            mode: deliveryConfig.mode,
            androidDelayMs,
            desktopDelayMs,
            otherDelayMs,
            selectedUserIds: uniqueUserIds,
            selectedUsersDelayMs,
            selectedOnlyDelayMs,
          },
        },
      },
      201
    );
  } catch (error) {
    if (error.code === 11000) {
      return json(
        {
          success: false,
          message:
            "This giftcode has already been published for this game.",
          code: "DUPLICATE_GIFTCODE",
        },
        409
      );
    }

    console.error("Distribution POST error:", error);

    return json(
      { message: "Unable to publish giftcode." },
      500
    );
  }
}
