import mongoose from "mongoose";

// Images uploaded from the admin panel, stored in MongoDB so no extra service is needed. Served at /api/media/:id.
const MediaSchema = new mongoose.Schema(
  {
    name: { type: String, default: "image" },
    mime: { type: String, required: true },
    size: { type: Number, default: 0 },
    data: { type: Buffer, required: true },
  },
  { timestamps: true }
);

export const Media = mongoose.model("Media", MediaSchema);
