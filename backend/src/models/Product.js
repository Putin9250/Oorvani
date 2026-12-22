import mongoose from "mongoose";

const ProductSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, index: true }, // new-arrivals | kurtas | co-ords | sarees | sale
    categoryLabel: { type: String, required: true },
    price: { type: Number, required: true, min: 1 }, // selling price in rupees
    mrp: { type: Number, required: true, min: 1 },
    // Extra places to show the product (for example "new-arrivals" and "sale") besides its main category.
    collections: { type: [String], default: [], index: true },
    tags: { type: [String], default: [] }, // extra words that search should match
    images: { type: [String], default: [] }, // Cloudinary URLs (paste into the admin panel / sheet import)
    imageMeta: { type: [new mongoose.Schema({ url: String, alt: { type: String, default: "" }, colour: { type: String, default: "" } }, { _id: false })], default: [] }, // description and colour of a photo
    colours: { type: [{ name: String, hex: String }], default: [] },
    sizes: { type: [String], default: [] },
    ownSizeOrder: { type: Boolean, default: false }, // true when the sizes were put in order by hand; otherwise the shop shows XS, S, M ...
    // Pieces per colour + size combination. When present, `stock` is their total (kept for lists and schema.org).
    sizePrices: { type: [new mongoose.Schema({ size: String, price: { type: Number, min: 1 }, mrp: { type: Number, min: 0, default: 0 } }, { _id: false })], default: [] },
    variants: { type: [new mongoose.Schema({ color: { type: String, default: "" }, size: { type: String, default: "" }, stock: { type: Number, default: 0, min: 0 } }, { _id: false })], default: [] },
    stock: { type: Number, default: 50, min: 0 },
    hsn: { type: String, default: "" }, // for the GST invoice
    gstRate: { type: Number, default: null, min: 0, max: 40 }, // percent, already included in the price
    description: { type: String, default: "" },
    // Values for the custom fields defined in the admin panel (see FieldDef). Keys are FieldDef.key.
    attrs: { type: mongoose.Schema.Types.Mixed, default: {} },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, suppressReservedKeysWarning: true }
);
ProductSchema.index({ active: 1, category: 1, createdAt: 1 });

export const Product = mongoose.model("Product", ProductSchema);
