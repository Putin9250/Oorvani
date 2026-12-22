// npm run check:prices   Read-only: lists every product whose prices look wrong. Nothing is changed.
import mongoose from "mongoose";
import { config } from "../src/config.js";
import { Product } from "../src/models/Product.js";
import { oddSizePrices, priceErrors } from "../src/lib/prices.js";

if (!config.mongoUrl) { console.error("MONGO_URL is required. Add it to backend/.env"); process.exit(1); }
await mongoose.connect(config.mongoUrl, { autoIndex: false, autoCreate: false });
let n = 0;
for (const p of await Product.find({ slug: { $type: "string" } }).lean()) {
  const why = [...priceErrors(p), ...oddSizePrices(p).map((s) => `Size ${s.size} at ₹${s.price} is more than 50% away from the main price ₹${p.price}.`)];
  if (why.length) { n++; console.log(`\n${p.name} (${p.slug})${p.active ? "" : " [hidden]"}\n  - ${why.join("\n  - ")}`); }
}
console.log(n ? `\n${n} product(s) need a look.` : "All prices look fine.");
await mongoose.disconnect();
