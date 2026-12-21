import mongoose from "mongoose";

const ProductSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, index: true }, // new-arrivals | kurtas | co-ords | sarees | sale
    categoryLabel: { type: String, required: true },
    price: { type: Number, required: true, min: 1 }, // selling price in rupees
    mrp: { type: Number, required: true, min: 1 },
    images: { type: [String], default: [] }, // Cloudinary URLs (paste into the admin panel / sheet import)
    colours: { type: [{ name: String, hex: String }], default: [] },
    sizes: { type: [String], default: [] },
    // Pieces per colour + size combination. When present, `stock` is their total (kept for lists and schema.org).
    sizePrices: { type: [new mongoose.Schema({ size: String, price: { type: Number, min: 1 }, mrp: { type: Number, min: 0, default: 0 } }, { _id: false })], default: [] },
    variants: { type: [new mongoose.Schema({ color: { type: String, default: "" }, size: { type: String, default: "" }, stock: { type: Number, default: 0, min: 0 } }, { _id: false })], default: [] },
    stock: { type: Number, default: 50, min: 0 },
    description: { type: String, default: "" },
    // Values for the custom fields defined in the admin panel (see FieldDef). Keys are FieldDef.key.
    attrs: { type: mongoose.Schema.Types.Mixed, default: {} },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const Product = mongoose.model("Product", ProductSchema);
