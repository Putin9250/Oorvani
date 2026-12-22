import mongoose from "mongoose";

const { Mixed } = mongoose.Schema.Types;

// One small document (key "site"): the texts from Admin > SEO & metadata. The groups below were saved by earlier versions;
// store details now live in backend/store.config.js, which wins over them.
const SettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    siteName: { type: String, default: "Oorvani" },
    defaultDescription: { type: String, default: "" },
    defaultOgImage: { type: String, default: "" },
    robotsDisallow: { type: [String], default: [] }, // extra paths to block in robots.txt
    home: Mixed, // Admin > Home page: { "new-arrivals": { on, items: [slug, ...] }, ... }
    store: Mixed, social: Mixed, delivery: Mixed, payments: Mixed, features: Mixed,
    policies: Mixed, // { privacy: { html, updatedAt }, ... }; empty = the text that ships with the site
    sizeGuides: { type: [Mixed], default: undefined }, // [{ category, note, columns, rows }], measurements in inches
  },
  { timestamps: true }
);

export const Setting = mongoose.model("Setting", SettingSchema);
