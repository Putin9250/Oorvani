// npm run fix:data              Shows what would change. Nothing is written.
// npm run fix:data:apply        Saves a backup of every affected document in backend/backups, then makes the changes.
import mongoose from "mongoose";
import { mkdirSync, writeFileSync } from "node:fs";
import { config } from "../src/config.js";
import { Product } from "../src/models/Product.js";
import { Order } from "../src/models/Order.js";
import { badSizePrice } from "../src/lib/prices.js";

const apply = process.argv.includes("--apply");
if (!config.mongoUrl) { console.error("MONGO_URL is required. Add it to backend/.env"); process.exit(1); }
await mongoose.connect(config.mongoUrl, { autoIndex: false, autoCreate: false });
const jobs = [];

for (const p of await Product.find({ slug: { $type: "string" } }).lean()) {
  const set = {}, why = [], bad = (p.sizePrices || []).filter(badSizePrice);
  if (bad.length) { set.sizePrices = p.sizePrices.filter((s) => !badSizePrice(s)); why.push(`remove wrong size prices (${bad.map((s) => `${s.size}: ₹${s.price}, original ₹${s.mrp}`).join("; ")}), so those sizes cost ₹${p.price}`); }
  if (/^zz-/.test(p.slug) && p.active) { set.active = false; why.push("hide this test product"); }
  if (/sareee\b/i.test(p.name)) { set.name = p.name.replace(/(sare)e+\b/i, "$1e"); why.push(`correct the name to "${set.name}"`); }
  if (why.length) jobs.push({ kind: "products", doc: p, why, run: () => Product.updateOne({ _id: p._id }, { $set: set }) });
}
// Unpaid online orders that older versions left looking like real ones.
for (const o of await Order.find({ orderId: { $type: "string" }, payMethod: "online", payStatus: "failed", status: { $nin: ["cancelled", "payment_pending"] } }).lean()) {
  jobs.push({ kind: "orders", doc: o, why: [`payment failed but the order is "${o.status}": mark it cancelled${o.stockReleased ? "" : " and return its pieces to stock"}`], run: async () => {
    const r = await Order.updateOne({ _id: o._id, status: o.status }, { status: "cancelled", cancelReason: "Payment was not completed", stockReleased: true, $push: { timeline: { at: new Date(), by: "system", text: "Payment had failed, order closed" } } });
    if (!r.modifiedCount || o.stockReleased) return;
    for (const i of o.items) {
      const u = await Product.updateOne({ slug: i.slug, variants: { $elemMatch: { color: i.color || "", size: i.size || "" } } }, { $inc: { "variants.$.stock": i.qty, stock: i.qty } });
      if (!u.matchedCount) await Product.updateOne({ slug: i.slug, "variants.0": { $exists: false } }, { $inc: { stock: i.qty } });
    }
  } });
}

// The admin no longer has team logins or an activity list, so what they stored can go.
const db = mongoose.connection.db;
for (const [name, what] of [["oorvani_audit", "old activity list"], ["oorvani_admins", "old team logins"]]) {
  const docs = await db.collection(name).find().toArray();
  if (docs.length) jobs.push({ kind: name, doc: { name: what }, docs, why: [`remove ${docs.length} entries to free space`], run: () => db.collection(name).drop() });
}

for (const j of jobs) console.log(`${j.doc.name || j.doc.orderId} (${j.doc.slug || j.kind})\n  - ${j.why.join("\n  - ")}`);
if (!jobs.length) console.log("Nothing to fix.");
else if (!apply) console.log(`\n${jobs.length} change(s) found. Nothing was written. To make them: npm run fix:data:apply`);
else {
  const dir = new URL("../backups/", import.meta.url), file = new URL(`before-fix-${new Date().toISOString().replace(/[:.]/g, "-")}.json`, dir);
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, JSON.stringify(jobs.flatMap((j) => (j.docs || [j.doc]).map((document) => ({ collection: j.kind, document }))), null, 1), { flag: "wx" });
  console.log(`\nBackup saved: backend/backups/${file.pathname.split("/").pop()}`);
  for (const j of jobs) await j.run();
  console.log(`${jobs.length} change(s) made.`);
}
await mongoose.disconnect();
