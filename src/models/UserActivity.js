import mongoose from "mongoose";

const UserActivitySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    deviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Device",
      required: true,
      index: true,
    },
    giftcodeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Giftcode",
      required: true,
      index: true,
    },
    action: {
      type: String,
      enum: ["copy"],
      default: "copy",
      required: true,
    },
    // Client-reported interval is a behavioral signal, not trusted identity data.
    clientIntervalMs: {
      type: Number,
      min: 0,
      max: 86400000,
      default: null,
    },
    riskScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    riskReasons: {
      type: [String],
      default: [],
    },
    flagged: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  { timestamps: true }
);

UserActivitySchema.index({ deviceId: 1, action: 1, createdAt: -1 });
UserActivitySchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 60 * 60 * 24 * 90 }
);

export default mongoose.models.UserActivity ||
  mongoose.model("UserActivity", UserActivitySchema);
