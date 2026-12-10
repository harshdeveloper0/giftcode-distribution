import mongoose from "mongoose";

const BrowserControlSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: "mini-browser",
    },
    enabled: {
      type: Boolean,
      default: false,
    },
    url: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2048,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

export default mongoose.models.BrowserControl ||
  mongoose.model("BrowserControl", BrowserControlSchema);
