import mongoose from "mongoose";

// Name, photo, price and tax details are copied onto the order, so it stays correct when the product changes or goes away.
const ItemSchema = new mongoose.Schema(
  { slug: String, name: String, image: String, price: Number, mrp: Number, qty: Number, color: String, size: String, sku: String, hsn: String, gstRate: Number },
  { _id: false }
);
const Mixed = mongoose.Schema.Types.Mixed;

export const STATUSES = ["payment_pending", "placed", "confirmed", "shipped", "delivered", "returned", "cancelled"];

const OrderSchema = new mongoose.Schema(
  {
    orderId: { type: String, unique: true, index: true },
    userId: { type: String, index: true, default: null }, // Clerk user id; null for guest checkout
    items: [ItemSchema],
    subtotal: Number,
    discount: { type: Number, default: 0 },
    coupon: { type: String, default: "" },
    shipping: { type: Number, default: 0 },
    codFee: { type: Number, default: 0 },
    total: Number, // whole rupees; computed on the server, never trusted from the browser
    address: { name: String, phone: String, email: String, line1: String, line2: String, city: String, state: String, pin: String, type: { type: String } },
    payMethod: { type: String, enum: ["online", "cod"], required: true },
    // cod = to be collected on delivery; it becomes "paid" when the cash is recorded.
    payStatus: { type: String, enum: ["pending", "paid", "failed", "cod"], default: "pending", index: true },
    status: { type: String, enum: STATUSES, default: "placed" },
    razorpay: { orderId: String, paymentId: String, method: String, detail: String }, // method and detail: how the customer paid, e.g. UPI and asha@okhdfc
    paidAt: Date,
    fingerprint: String, // same customer + same items: a retry reuses the unpaid order
    idempotencyKey: String,
    needsRefund: { type: Boolean, default: false }, // paid after it was cancelled and the pieces were already gone
    codCollectedAt: Date,
    cancelReason: { type: String, default: "" },
    tracking: { courier: String, number: String, url: String, shippedAt: Date },
    returnRequest: { type: Mixed, default: undefined }, // { kind, reason, status, at, updatedAt }
    refunds: { type: [new mongoose.Schema({ refundId: String, amount: Number, method: String, status: String, by: String, at: Date, note: String, creditNote: String }, { _id: false })], default: [] },
    refunded: { type: Number, default: 0 },
    invoice: { type: Mixed, default: undefined }, // frozen when issued, see lib/invoice.js
    timeline: { type: [new mongoose.Schema({ at: Date, by: String, text: String }, { _id: false })], default: [] },
    notes: { type: [new mongoose.Schema({ at: Date, by: String, text: String }, { _id: false })], default: [] },
    stockReleased: { type: Boolean, default: false },
  },
  { timestamps: true }
);
OrderSchema.index({ userId: 1, createdAt: -1 });
OrderSchema.index({ status: 1, createdAt: -1 });
OrderSchema.index({ "razorpay.orderId": 1 }, { unique: true, partialFilterExpression: { "razorpay.orderId": { $type: "string" } } });
OrderSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } });

export const Order = mongoose.model("Order", OrderSchema);
