// Loads the starter catalogue. Safe to re-run: it upserts by slug and does not overwrite stock.
import mongoose from "mongoose";
import { readFileSync } from "node:fs";
import { config } from "./config.js";
import { Product } from "./models/Product.js";

if (!config.mongoUrl) { console.error("MONGO_URL is required. Add it to backend/.env"); process.exit(1); }
const items = JSON.parse(readFileSync(new URL("../seed/products.json", import.meta.url), "utf8"));
await mongoose.connect(config.mongoUrl);
for (const { stock, ...p } of items) await Product.updateOne({ slug: p.slug }, { $set: p, $setOnInsert: { stock } }, { upsert: true });
console.log(`Seeded ${items.length} products`);
await mongoose.disconnect();
