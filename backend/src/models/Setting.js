import mongoose from "mongoose";

// One document (key "site") with the global SEO defaults used by the storefront.
const SettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    siteName: { type: String, default: "Oorvani" },
    defaultDescription: { type: String, default: "" },
    defaultOgImage: { type: String, default: "" },
    robotsDisallow: { type: [String], default: [] }, // extra paths to block in robots.txt
  },
  { timestamps: true }
);

export const Setting = mongoose.model("Setting", SettingSchema);
