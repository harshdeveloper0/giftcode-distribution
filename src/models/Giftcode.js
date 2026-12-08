
import mongoose from "mongoose";

const DeliveryConfigSchema = new mongoose.Schema(
  {
    mode: {
      type: String,
      enum: ["all", "android", "desktop", "selectedUsers"],
      required: true,
    },

    androidDelayMs: {
      type: Number,
      default: 0,
      min: 0,
      max: 86400000,
    },

    desktopDelayMs: {
      type: Number,
      default: 0,
      min: 0,
      max: 86400000,
    },

    otherDelayMs: {
      type: Number,
      default: 0,
      min: 0,
      max: 86400000,
    },

    selectedUserIds: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    }],

    selectedUsersDelayMs: {
      type: Number,
      default: 0,
      min: 0,
      max: 86400000,
    },

    selectedOnlyDelayMs: {
      type: Number,
      default: 0,
      min: 0,
      max: 86400000,
    },
  },
  { _id: false }
);

const GiftcodeSchema = new mongoose.Schema(
  {
    game: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },

    gameKey: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

    code: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250,
    },

    codeKey: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },

    note: {
      type: String,
      trim: true,
      maxlength: 250,
      default: "",
    },

    // Undefined on old records; those remain immediately available.
    deliveryConfig: {
      type: DeliveryConfigSchema,
      default: undefined,
    },

    status: {
      type: String,
      enum: ["broadcasted", "revoked"],
      default: "broadcasted",
      index: true,
    },

    broadcastAt: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

GiftcodeSchema.index(
  { gameKey: 1, codeKey: 1 },
  { unique: true }
);

GiftcodeSchema.index({
  status: 1,
  broadcastAt: -1,
});

export default mongoose.models.Giftcode ||
  mongoose.model("Giftcode", GiftcodeSchema);
