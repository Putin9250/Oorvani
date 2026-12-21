import mongoose from "mongoose";

// One row per custom product field created in the admin panel (e.g. "Fabric", "Care instructions", "Occasion").
const FieldDefSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true }, // stored in product.attrs[key]
    label: { type: String, required: true },
    type: { type: String, enum: ["text", "textarea", "number", "select", "boolean"], default: "text" },
    options: { type: [String], default: [] }, // for type "select"
    showOnPdp: { type: Boolean, default: true }, // show as a section on the product page
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const FieldDef = mongoose.model("FieldDef", FieldDefSchema);
