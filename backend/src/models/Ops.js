import mongoose from "mongoose";

// Small helper collections. Every one that can grow has an automatic expiry, so the free MongoDB plan does not fill up.
// Names start with "oorvani_" because the database may be shared with other apps.
const { Schema } = mongoose, DAY = 86400;
const make = (name, coll, def, idx = []) => {
  const s = new Schema(def, { timestamps: true, collection: "oorvani_" + coll, versionKey: false });
  idx.forEach(([k, o]) => s.index(k, o));
  return mongoose.model(name, s);
};
const text = { type: String, default: "" };

export const ContactMessage = make("ContactMessage", "messages", { name: text, email: text, orderNumber: text, message: text, status: { type: String, enum: ["new", "replied", "closed"], default: "new" } }, [[{ status: 1, createdAt: -1 }], [{ createdAt: 1 }, { expireAfterSeconds: 365 * DAY }]]);
export const Subscriber = make("Subscriber", "subscribers", { email: { type: String, required: true }, source: text, consentAt: Date, unsubscribedAt: { type: Date, default: null } }, [[{ email: 1 }, { unique: true }]]);
export const Email = make("Email", "emails", { to: String, subject: String, html: String, type: String, orderId: text, replyTo: text, status: { type: String, default: "queued" }, tries: { type: Number, default: 0 }, error: text, nextAt: { type: Date, default: Date.now } }, [[{ status: 1, nextAt: 1 }], [{ orderId: 1 }], [{ createdAt: 1 }, { expireAfterSeconds: 60 * DAY }]]);
export const StockMove = make("StockMove", "stock_moves", { slug: String, color: text, size: text, change: Number, reason: String, ref: text, by: text }, [[{ slug: 1, createdAt: -1 }], [{ createdAt: 1 }, { expireAfterSeconds: 180 * DAY }]]);
export const Counter = make("Counter", "counters", { _id: String, seq: { type: Number, default: 0 } });
export const Customer = make("Customer", "customers", { userId: { type: String, required: true }, addresses: { type: [Schema.Types.Mixed], default: [] }, cart: { type: [Schema.Types.Mixed], default: [] }, wish: { type: [String], default: [] } }, [[{ userId: 1 }, { unique: true }]]);
export const Coupon = make("Coupon", "coupons", { code: { type: String, required: true }, type: { type: String, enum: ["percent", "flat"], default: "percent" }, value: { type: Number, min: 1 }, minTotal: { type: Number, default: 0 }, maxDiscount: { type: Number, default: 0 }, startsAt: Date, endsAt: Date, usageLimit: { type: Number, default: 0 }, perCustomer: { type: Number, default: 1 }, used: { type: Number, default: 0 }, active: { type: Boolean, default: true } }, [[{ code: 1 }, { unique: true }]]);
export const Review = make("Review", "reviews", { slug: String, userId: String, orderId: String, name: text, rating: { type: Number, min: 1, max: 5 }, title: text, text, status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" } }, [[{ slug: 1, status: 1, createdAt: -1 }], [{ userId: 1, slug: 1 }, { unique: true }]]);
export const StockAlert = make("StockAlert", "stock_alerts", { slug: String, color: text, size: text, email: String }, [[{ slug: 1, color: 1, size: 1, email: 1 }, { unique: true }], [{ createdAt: 1 }, { expireAfterSeconds: 180 * DAY }]]);
export const Redirect = make("Redirect", "redirects", { from: { type: String, required: true }, to: String }, [[{ from: 1 }, { unique: true }]]);
export const SearchMiss = make("SearchMiss", "search_misses", { term: { type: String, required: true }, count: { type: Number, default: 0 } }, [[{ term: 1 }, { unique: true }], [{ updatedAt: 1 }, { expireAfterSeconds: 90 * DAY }]]);
export const Collection = make("Collection", "collections", { slug: { type: String, required: true }, name: String, image: text, intro: text, seoTitle: text, seoDescription: text, order: { type: Number, default: 100 }, hidden: { type: Boolean, default: false } }, [[{ slug: 1 }, { unique: true }]]);
export const ImportBackup = make("ImportBackup", "import_backups", { by: String, before: [Schema.Types.Mixed], created: [String] }, [[{ createdAt: 1 }, { expireAfterSeconds: 14 * DAY }]]);
