import mongoose from "mongoose";

const ItemSchema = new mongoose.Schema(
  { slug: String, name: String, image: String, price: Number, mrp: Number, qty: Number, color: String, size: String },
  { _id: false }
);

const OrderSchema = new mongoose.Schema(
  {
    orderId: { type: String, unique: true, index: true },
    userId: { type: String, index: true, default: null }, // Clerk user id; null for guest checkout
    items: [ItemSchema],
    total: Number, // rupees; computed on the server, never trusted from the browser
    address: { name: String, phone: String, email: String, line1: String, line2: String, city: String, state: String, pin: String, type: { type: String } },
    payMethod: { type: String, enum: ["online", "cod"], required: true },
    payStatus: { type: String, enum: ["pending", "paid", "failed", "cod"], default: "pending", index: true },
    status: { type: String, enum: ["placed", "confirmed", "shipped", "delivered", "cancelled"], default: "placed" },
    razorpay: { orderId: String, paymentId: String },
    stockReleased: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Order = mongoose.model("Order", OrderSchema);
