
import mongoose from "mongoose";

const DeviceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },

    deviceType: {
      type: String,
      enum: ["desktop", "android", "ios", "tablet", "other"],
      default: "other",
    },

    os: {
      type: String,
      default: "Unknown",
    },

    browser: {
      type: String,
      default: "Unknown",
    },

    deviceModel: {
      type: String,
      default: "Unknown",
    },

    ipAddress: {
      type: String,
      default: "Unknown",
    },

    status: {
      type: String,
      enum: ["pending", "approved", "blocked"],
      default: "approved",
    },

    firstLoginAt: {
      type: Date,
      default: Date.now,
    },

    lastSeenAt: {
      type: Date,
      default: Date.now,
    },

    approvedAt: Date,
    blockedAt: Date,
  },
  { timestamps: true }
);

export default mongoose.models.Device ||
  mongoose.model("Device", DeviceSchema);
