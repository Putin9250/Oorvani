import mongoose from "mongoose";

// Photos stored in the database by earlier versions. They stay visible at /api/media/:id, but no new ones are added:
// photos now go to Cloudinary or S3.
export const Media = mongoose.model("Media", new mongoose.Schema({ name: String, mime: { type: String, required: true }, size: Number, data: { type: Buffer, required: true } }, { timestamps: true }));
