import mongoose from "mongoose";

// Per-page SEO override, keyed by public path ("/", "/about", "/product/<slug>", "/blog/<slug>").
const SeoEntrySchema = new mongoose.Schema(
  {
    path: { type: String, required: true, unique: true },
    title: { type: String, default: "" },
    description: { type: String, default: "" },
    canonical: { type: String, default: "" },
    ogImage: { type: String, default: "" },
    noindex: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const SeoEntry = mongoose.model("SeoEntry", SeoEntrySchema);
