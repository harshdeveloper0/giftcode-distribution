
import { NextResponse } from "next/server";

import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import Game from "@/models/Game";

const DEFAULT_GAMES = [
  "55 Club",
  "91 Club",
  "in999 Club",
];

export async function GET() {
  try {
    const admin = await getCurrentUser();

    if (!admin || admin.role !== "admin") {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 403 }
      );
    }

    await connectDB();

    await Promise.all(
      DEFAULT_GAMES.map((name) =>
        Game.updateOne(
          { gameKey: name.toLowerCase() },
          {
            $setOnInsert: {
              name,
              gameKey: name.toLowerCase(),
              isDefault: true,
              isActive: true,
            },
          },
          { upsert: true }
        )
      )
    );

    const games = await Game.find({ isActive: true })
      .select("name gameKey isDefault")
      .sort({ isDefault: -1, createdAt: 1 })
      .lean();

    return NextResponse.json(
      {
        success: true,
        games: games.map((game) => ({
          id: game._id.toString(),
          name: game.name,
          gameKey: game.gameKey,
          isDefault: game.isDefault,
        })),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Games GET error:", error);

    return NextResponse.json(
      { message: "Unable to load games." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const admin = await getCurrentUser();

    if (!admin || admin.role !== "admin") {
      return NextResponse.json(
        { message: "Unauthorized." },
        { status: 403 }
      );
    }

    const body = await request.json();

    const name = String(body.name || "")
      .trim()
      .replace(/\s+/g, " ");

    if (name.length < 2 || name.length > 60) {
      return NextResponse.json(
        { message: "Game name must be 2-60 characters." },
        { status: 400 }
      );
    }

    await connectDB();

    const game = await Game.create({
      name,
      gameKey: name.toLowerCase(),
      isDefault: false,
      isActive: true,
      createdBy: admin.id,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Game added successfully.",
        game: {
          id: game._id.toString(),
          name: game.name,
          gameKey: game.gameKey,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error.code === 11000) {
      return NextResponse.json(
        { message: "This game already exists." },
        { status: 409 }
      );
    }

    console.error("Games POST error:", error);

    return NextResponse.json(
      { message: "Unable to add game." },
      { status: 500 }
    );
  }
}
