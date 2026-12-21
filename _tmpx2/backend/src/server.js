import mongoose from "mongoose";
import { config, missingConfig } from "./config.js";
import { createApp } from "./app.js";
import { Order } from "./models/Order.js";
import { releaseStock } from "./routes/orders.js";

const miss = missingConfig();
if (miss.length) console.warn(`[config] Missing env vars: ${miss.join(", ")} (see backend/.env.example)`);
if (!config.mongoUrl) { console.error("MONGO_URL is required. Add it to backend/.env"); process.exit(1); }

await mongoose.connect(config.mongoUrl);
console.log("MongoDB connected");

// Releases stock held by online orders that were never paid (abandoned Razorpay checkouts).
setInterval(async () => {
  try {
    const cutoff = new Date(Date.now() - 30 * 60 * 1000);
    const stale = await Order.find({ payMethod: "online", payStatus: "pending", stockReleased: false, createdAt: { $lt: cutoff } }).limit(50);
    for (const o of stale) {
      await releaseStock(o.items);
      o.stockReleased = true; o.payStatus = "failed"; o.status = "cancelled";
      await o.save();
    }
  } catch (e) { console.error("sweeper", e.message); }
}, 10 * 60 * 1000).unref();

createApp().listen(config.port, () => console.log(`API listening on http://localhost:${config.port}`));
