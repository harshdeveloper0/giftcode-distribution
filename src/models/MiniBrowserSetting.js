import mongoose from "mongoose";

const MiniBrowserSettingSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      default: "mini-browser",
    },
    enabled: {
      type: Boolean,
      default: false,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export default mongoose.models.MiniBrowserSetting ||
  mongoose.model("MiniBrowserSetting", MiniBrowserSettingSchema);
