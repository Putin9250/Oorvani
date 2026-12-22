// Whole-shop tests against a real database. They only run when MONGO_TEST_URL points to a throwaway MongoDB:
//   MONGO_TEST_URL=mongodb://127.0.0.1:27017 npm test
// They use their own database (oorvani_test) and delete it, so never point this at the real one.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, createHmac } from "node:crypto";
import { SignJWT } from "jose";
import mongoose from "mongoose";
import own from "../store.config.js";

const URL_ = process.env.MONGO_TEST_URL, opt = { skip: URL_ ? false : "MONGO_TEST_URL is not set" };
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
for (const k of ["store", "social", "delivery", "payments", "features"]) own[k] = {}; // the tests do not depend on what the owner filled in
Object.assign(process.env, { S3_BUCKET: "my-shop", S3_REGION: "ap-south-1", S3_ACCESS_KEY_ID: "id", S3_SECRET_ACCESS_KEY: "top-secret", S3_PUBLIC_URL: "https://img.oorvani.test", CLOUDINARY_CLOUD_NAME: "", CLERK_JWT_KEY: publicKey.export({ type: "spki", format: "pem" }), CLERK_ISSUER: "https://t.clerk.accounts.dev", RAZORPAY_KEY_ID: "rzp_test_x", RAZORPAY_KEY_SECRET: "sec", RAZORPAY_WEBHOOK_SECRET: "hook", STOREFRONT_ADMIN_KEY: "0123456789abcdef-key", ADMIN_EMAIL: "", ADMIN_PASSWORD: "", ADMIN_PASSWORD_HASH: "", BREVO_API_KEY: "k", MAIL_FROM: "Oorvani <a@b.co>" });

let srv, base, M, orders, rzCount = 0, mails = [], mailDown = false, captured = {}, held = {}, collected = [], refundAnswer = () => ({ status: 200, body: { id: "rfnd_" + Math.random(), status: "processed" } });
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, o = {}) => {
  url = String(url);
  const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
  if (url.startsWith("https://api.razorpay.com/v1/orders/")) { const id = url.split("/")[5]; return json({ items: captured[id] ? [{ id: captured[id], status: held[captured[id]] ? "authorized" : "captured", amount: 100000, currency: "INR" }] : [] }); }
  if (/razorpay\.com\/v1\/payments\/.+\/capture/.test(url)) { const id = url.split("/")[5]; collected.push(id); delete held[id]; return json({ id, status: "captured" }); }
  if (url === "https://api.razorpay.com/v1/orders") return json({ id: "order_" + ++rzCount, amount: JSON.parse(o.body).amount, currency: "INR" });
  if (/razorpay\.com\/v1\/payments\/.+\/refund/.test(url)) { const a = refundAnswer(JSON.parse(o.body)); return json(a.body, a.status); }
  if (url.startsWith("https://api.brevo.com")) { if (mailDown) return json({}, 500); mails.push(JSON.parse(o.body)); return json({}); }
  if (url.startsWith("https://api.postalpincode.in")) throw new Error("offline");
  return realFetch(url, o);
};
const token = (sub) => new SignJWT({}).setProtectedHeader({ alg: "RS256" }).setSubject(sub).setIssuer(process.env.CLERK_ISSUER).setExpirationTime("1h").sign(privateKey);
const call = async (method, path, body, headers = {}) => { const r = await fetch(base + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) }); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { status: r.status, body: j, headers: r.headers }; };
const as = async (u) => ({ Authorization: "Bearer " + (await token(u)) });
const ADMIN = { "x-admin-key": "0123456789abcdef-key" };
const address = { name: "Asha Rao", phone: "9876543210", email: "asha@example.com", line1: "1 MG Road", city: "Mumbai", state: "maharashtra", pin: "400001" };
const buy = async (u, items, x = {}) => call("POST", "/api/orders", { items, address, pay: "cod", ...x }, await as(u));
const stock = async (slug) => (await M.Product.findOne({ slug }).lean()).stock;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const make = (slug, x = {}) => call("POST", "/api/admin/products", { slug, name: slug, category: "kurtas", price: 1000, mrp: 1500, images: ["/product-images/a.jpg"], stock: 5, ...x }, ADMIN);
const sig = (oid, pid) => createHmac("sha256", "sec").update(`${oid}|${pid}`).digest("hex");
const hook = (ev) => { const raw = JSON.stringify(ev); return realFetch(base + "/api/webhooks/razorpay", { method: "POST", headers: { "x-razorpay-signature": createHmac("sha256", "hook").update(raw).digest("hex") }, body: raw }); };

before(async () => {
  if (!URL_) return;
  await mongoose.connect(URL_, { dbName: "oorvani_test", directConnection: true });
  await mongoose.connection.dropDatabase();
  const app = await import("../src/app.js");
  M = { ...(await import("../src/models/Product.js")), ...(await import("../src/models/Order.js")), ...(await import("../src/models/Ops.js")) };
  orders = await import("../src/lib/orders.js");
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  srv = app.createApp().listen(0); base = `http://127.0.0.1:${srv.address().port}`;
});
after(async () => { if (!URL_) return; srv.close(); await wait(200); await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });

test("health checks the database", opt, async () => assert.equal((await call("GET", "/api/health")).status, 200));

test("bad size prices are refused on create, update and import", opt, async () => {
  const bad = { sizes: ["S"], sizePrices: [{ size: "S", price: 111, mrp: 11 }] };
  assert.equal((await make("bad", bad)).status, 400);
  assert.equal((await make("kurta-a")).status, 201);
  assert.equal((await call("PUT", "/api/admin/products/kurta-a", bad, ADMIN)).status, 400);
  const imp = await call("POST", "/api/admin/products/import", { items: [{ slug: "kurta-a", ...bad }, { slug: "new-one", name: "N", category: "kurtas", price: 10, images: ["/a.jpg"] }] }, ADMIN);
  assert.equal(imp.status, 400); assert.equal(await M.Product.countDocuments({ slug: "new-one" }), 0, "nothing is half imported");
  const odd = { sizes: ["S"], sizePrices: [{ size: "S", price: 300 }] };
  assert.equal((await call("PUT", "/api/admin/products/kurta-a", odd, ADMIN)).body.code, "CONFIRM_PRICE");
  assert.equal((await call("PUT", "/api/admin/products/kurta-a", { ...odd, confirmPrices: true }, ADMIN)).status, 200);
  assert.equal((await call("PUT", "/api/admin/products/kurta-a", { sizes: [], sizePrices: [] }, ADMIN)).status, 200);
});

test("a bad size price already in the database is never charged or shown", opt, async () => {
  await M.Product.create({ slug: "rani", name: "Rani", category: "sarees", categoryLabel: "Sarees", price: 4490, mrp: 6490, images: ["/a.jpg"], sizes: ["S"], sizePrices: [{ size: "S", price: 111, mrp: 11 }], stock: 5 });
  const r = await buy("u0", [{ id: "rani", size: "S", qty: 1, price: 1 }]);
  assert.equal(r.status, 201); assert.equal(r.body.order.total, 4490, "browser and wrong prices are ignored");
  assert.deepEqual((await call("GET", "/api/products/rani")).body.sizePrices, [{ size: "S", price: 4490, mrp: 6490 }]);
});

test("a product without a photo cannot go live", opt, async () => {
  assert.equal((await make("nophoto", { images: [] })).body.code, "NEEDS_PHOTO");
  assert.equal((await make("nophoto", { images: [], active: false })).status, 201);
  assert.equal((await call("PUT", "/api/admin/products/nophoto", { active: true }, ADMIN)).status, 400);
  assert.equal((await call("GET", "/api/products/nophoto")).status, 404);
});

test("last piece: only one of two simultaneous orders succeeds", opt, async () => {
  await make("last", { stock: 1 });
  const r = await Promise.all([buy("a1", [{ id: "last", qty: 1 }]), buy("a2", [{ id: "last", qty: 1 }])]);
  assert.deepEqual(r.map((x) => x.status).sort(), [201, 409]); assert.equal(await stock("last"), 0);
});

test("the number set in the admin is the number customers can buy, and it comes back when an order is cancelled", opt, async () => {
  await make("journey", { sizes: ["S", "M"], variants: [{ size: "S", stock: 9 }, { size: "M", stock: 0 }] });
  const set = (n, seen) => call("PUT", "/api/admin/products/journey", { variants: [{ size: "S", stock: n }, { size: "M", stock: 0 }], stockSeen: seen }, ADMIN), live = async () => (await call("GET", "/api/products/live?ids=journey")).body.items[0], S = (qty) => [{ id: "journey", size: "S", qty }];
  assert.equal((await set(3, 9)).status, 200); assert.deepEqual([(await live()).st, (await live()).v], [3, [["", "S", 3], ["", "M", 0]]]);
  assert.match((await buy("j", S(4))).body.error, /^Only 3 left of journey \(S\)/); assert.match((await buy("j", [{ id: "journey", size: "M", qty: 1 }])).body.error, /out of stock/);
  const id = (await buy("j", S(2))).body.order.orderId; assert.equal((await live()).st, 1);
  assert.equal((await set(10, 3)).status, 409, "the admin form was open while someone ordered"); assert.equal((await live()).st, 1);
  assert.equal((await call("PATCH", "/api/admin/orders/" + id, { status: "cancelled", reason: "Test" }, ADMIN)).status, 200); assert.equal((await live()).st, 3);
});

test("quantity limit, hidden products, wrong options and changed totals are refused", opt, async () => {
  await make("opts", { sizes: ["S", "M"], colours: [{ name: "Red", hex: "#f00" }], variants: [{ color: "Red", size: "S", stock: 2 }, { color: "Red", size: "M", stock: 0 }] });
  assert.equal((await buy("b", [{ id: "opts", color: "Red", size: "S", qty: 11 }])).status, 400);
  assert.equal((await buy("b", [{ id: "opts", color: "Blue", size: "S", qty: 1 }])).status, 400);
  assert.equal((await buy("b", [{ id: { $gt: "" }, qty: 1 }])).status, 400);
  assert.equal((await buy("b", [{ id: "opts", color: "Red", size: "M", qty: 1 }])).status, 409);
  const p = await buy("b", [{ id: "opts", color: "Red", size: "S", qty: 1 }], { expect: 900 });
  assert.equal(p.status, 409); assert.equal(p.body.total, 1000); assert.equal(await stock("opts"), 2);
});

test("closing and retrying an online payment leaves one order; signature is checked; paying twice changes nothing", opt, async () => {
  await make("pay", { stock: 3 });
  const x = { pay: "online", key: "k1" }, a = await buy("p1", [{ id: "pay", qty: 1 }], x), b = await buy("p1", [{ id: "pay", qty: 1 }], x);
  assert.equal(a.body.order.status, "payment_pending"); assert.equal(a.body.order.orderId, b.body.order.orderId); assert.equal(await stock("pay"), 2);
  assert.equal((await call("GET", "/api/orders/mine", undefined, await as("p1"))).body.orders.length, 0);
  const oid = a.body.razorpay.orderId;
  assert.equal((await call("POST", "/api/orders/verify", { razorpay_order_id: oid, razorpay_payment_id: "pay_1", razorpay_signature: "f".repeat(64) })).status, 400);
  mails = [];
  const ev = { event: "payment.captured", payload: { payment: { entity: { id: "pay_1", order_id: oid, amount: 100000 } } } };
  assert.equal((await realFetch(base + "/api/webhooks/razorpay", { method: "POST", headers: { "x-razorpay-signature": "bad" }, body: JSON.stringify(ev) })).status, 400);
  assert.equal((await hook({ ...ev, payload: { payment: { entity: { id: "pay_1", order_id: oid, amount: 100 } } } })).status, 200);
  assert.equal((await M.Order.findOne({ orderId: a.body.order.orderId })).status, "payment_pending", "wrong amount is ignored");
  await hook(ev); await hook(ev);
  const v = await call("POST", "/api/orders/verify", { razorpay_order_id: oid, razorpay_payment_id: "pay_1", razorpay_signature: sig(oid, "pay_1") });
  assert.equal(v.body.order.status, "confirmed"); assert.equal(v.body.order.timeline.filter((t) => /Payment received/.test(t.text)).length, 1);
  await wait(150); assert.equal(mails.filter((m) => m.to[0].email === address.email).length, 1, "one confirmation email");
});

test("abandoned payments expire, a payment we missed is found, a late payment restores the order", opt, async () => {
  await make("drop", { stock: 1 });
  const a = await buy("d1", [{ id: "drop", qty: 1 }], { pay: "online" }), id = a.body.order.orderId, rz = a.body.razorpay.orderId;
  const old = () => M.Order.collection.updateOne({ orderId: id }, { $set: { createdAt: new Date(Date.now() - 45 * 60000) } });
  await orders.sweepPending(); assert.equal(await stock("drop"), 0, "still inside 30 minutes");
  await old(); await orders.sweepPending(); await orders.sweepPending();
  assert.equal(await stock("drop"), 1); assert.equal((await M.Order.findOne({ orderId: id })).status, "cancelled");
  await orders.markPaid(rz, "pay_late"); let o = await M.Order.findOne({ orderId: id });
  assert.equal(o.status, "confirmed"); assert.equal(await stock("drop"), 0);
  await make("drop2", { stock: 1 });
  const b = await buy("d2", [{ id: "drop2", qty: 1 }], { pay: "online" });
  await M.Order.collection.updateOne({ orderId: b.body.order.orderId }, { $set: { createdAt: new Date(Date.now() - 45 * 60000) } });
  captured[b.body.razorpay.orderId] = "pay_found"; await orders.sweepPending();
  assert.equal((await M.Order.findOne({ orderId: b.body.order.orderId })).status, "confirmed");
  await make("drop3", { stock: 1 });
  const c = await buy("d3", [{ id: "drop3", qty: 1 }], { pay: "online" });
  await M.Order.collection.updateOne({ orderId: c.body.order.orderId }, { $set: { createdAt: new Date(Date.now() - 45 * 60000) } });
  await orders.sweepPending(); await buy("d4", [{ id: "drop3", qty: 1 }]);
  await orders.markPaid(c.body.razorpay.orderId, "pay_x"); o = await M.Order.findOne({ orderId: c.body.order.orderId });
  assert.equal(o.needsRefund, true); assert.equal(o.status, "cancelled"); assert.equal(await stock("drop3"), 0);
});

test("without a webhook: a payment is found when the customer comes back, is collected, and is never replaced by a new order", opt, async () => {
  await make("hookless", { stock: 5 });
  const a = await buy("hookless-1", [{ id: "hookless", qty: 1 }], { pay: "online" });
  assert.equal(a.status, 201);
  captured[a.body.razorpay.orderId] = "pay_held"; held.pay_held = true; // approved, but the Razorpay account collects by hand
  const mine = await call("GET", "/api/orders/mine", undefined, await as("hookless-1"));
  assert.equal(mine.body.orders[0]?.status, "confirmed"); assert.deepEqual(collected, ["pay_held"]);
  const b = await buy("hookless-2", [{ id: "hookless", qty: 1 }], { pay: "online" });
  captured[b.body.razorpay.orderId] = "pay_b";
  assert.equal((await buy("hookless-2", [{ id: "hookless", qty: 2 }])).status, 201); // orders again without knowing the first went through
  const first = await M.Order.findOne({ orderId: b.body.order.orderId }).lean();
  assert.equal(first.payStatus, "paid"); assert.equal(first.status, "confirmed"); assert.equal(await stock("hookless"), 1);
});

test("old orders without a status and orders of other apps never break the order pages", opt, async () => {
  const at = new Date(), put = (d) => M.Order.collection.insertOne({ userId: "veteran", createdAt: at, updatedAt: at, ...d });
  await put({ items: [{ name: "Shoes", quantity: 1 }], amount: 900, payment: true }); // another app in the same database
  await put({ orderId: "OV-OLD-1", items: [{ name: "Old Kurta", price: 500, qty: 2 }] }); // an early order: no status, address, total or history
  const mine = (await call("GET", "/api/orders/mine", undefined, await as("veteran"))).body.orders;
  assert.deepEqual(mine.map((o) => [o.orderId, o.status, o.total, o.items.length]), [["OV-OLD-1", "placed", 1000, 1]]); assert.deepEqual(mine[0].address, {});
  const all = (await call("GET", "/api/admin/orders?limit=100", undefined, ADMIN)).body.orders;
  assert.ok(all.every((o) => o.orderId && o.status && o.address && Array.isArray(o.items))); assert.ok(all.some((o) => o.orderId === "OV-OLD-1"));
  assert.equal((await call("GET", "/api/admin/orders/OV-OLD-1", undefined, ADMIN)).status, 200);
  assert.equal((await call("GET", "/api/admin/orders/export.csv", undefined, ADMIN)).status, 200);
  await M.Order.collection.deleteMany({ userId: "veteran" });
});

test("photos: only Cloudinary, S3 or this site; uploads are signed for S3; nothing goes into the database", opt, async () => {
  const put = (u) => call("PUT", "/api/admin/products/kurta-a", { images: [u] }, ADMIN).then((r) => r.status);
  for (const u of ["https://res.cloudinary.com/x/image/upload/a.jpg", "https://my-shop.s3.ap-south-1.amazonaws.com/a.jpg", "https://s3.ap-south-1.amazonaws.com/my-shop/a.jpg", "https://my-shop.s3.amazonaws.com/a.jpg", "https://d111abc.cloudfront.net/a.jpg", "https://img.oorvani.test/a.jpg", "/product-images/a.jpg"]) assert.equal(await put(u), 200, u);
  for (const u of ["https://example.com/a.jpg", "http://res.cloudinary.com/a.jpg", "https://res.cloudinary.com.evil.com/a.jpg", "https://evil.com/s3.amazonaws.com/a.jpg", "https://my-shop.s3.ap-south-1.amazonaws.com/a.jpg?X-Amz-Expires=300", "javascript:alert(1)"]) assert.equal(await put(u), 400, u);
  assert.equal((await call("GET", "/api/admin/me", undefined, ADMIN)).body.photos, "s3");
  assert.equal((await call("POST", "/api/admin/upload-signature", { type: "image/webp" })).status, 401);
  assert.equal((await call("POST", "/api/admin/upload-signature", { type: "text/html" }, ADMIN)).status, 400);
  const s = (await call("POST", "/api/admin/upload-signature", { type: "image/webp" }, ADMIN)).body;
  assert.match(s.address, /^https:\/\/img\.oorvani\.test\/oorvani\/\w+-1200\.webp$/); assert.equal(s.puts.length, 2); assert.equal(JSON.stringify(s).includes("top-secret"), false);
  assert.match(s.puts[1], /^https:\/\/my-shop\.s3\.ap-south-1\.amazonaws\.com\/oorvani\/\w+-480\.webp\?X-Amz-Algorithm=.*X-Amz-SignedHeaders=cache-control%3Bcontent-type%3Bhost&X-Amz-Signature=[0-9a-f]{64}$/);
  assert.equal((await call("POST", "/api/admin/photos", { data: "x" }, ADMIN)).status, 404);
});
test("S3 signature matches the example in the AWS documentation", async () => {
  const { presign } = await import("../src/lib/photos.js");
  const u = presign({ method: "GET", host: "examplebucket.s3.amazonaws.com", path: "/test.txt", region: "us-east-1", key: "AKIAIOSFODNN7EXAMPLE", secret: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY", expires: 86400, now: new Date("2013-05-24T00:00:00Z") });
  assert.match(u, /X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404$/);
});

test("sizes keep the order set by hand; the account has no data download or delete address", opt, async () => {
  await make("own-order", { sizes: ["28", "S", "M"], ownSizeOrder: true, variants: [{ size: "28", stock: 0 }, { size: "S", stock: 2 }, { size: "M", stock: 0 }] });
  const p = (await call("GET", "/api/products/own-order")).body;
  assert.deepEqual(p.sizes, ["28", "S", "M"]); assert.equal(p.ownSizeOrder, true); assert.deepEqual(p.variants.map((v) => v.stock), [0, 2, 0]);
  assert.equal((await call("GET", "/api/me/export", undefined, await as("u1"))).status, 404);
  assert.equal((await call("DELETE", "/api/me", undefined, await as("u1"))).status, 404);
});

test("order steps: only valid ones, cancelling returns stock once, shipping needs tracking and issues the invoice", opt, async () => {
  await make("steps", { stock: 4, hsn: "6204", gstRate: 5 });
  const id = (await buy("s1", [{ id: "steps", qty: 2 }])).body.order.orderId, go = (status, x = {}) => call("PATCH", "/api/admin/orders/" + id, { status, ...x }, ADMIN);
  assert.equal((await go("delivered")).status, 409);
  assert.equal((await go("confirmed")).status, 200); assert.equal((await go("shipped")).status, 400);
  const s = await go("shipped", { courier: "Delhivery", number: "D1", url: "javascript:alert(1)" });
  assert.equal(s.status, 200); assert.match(s.body.order.invoice.no, /^OV\/\d{4}-\d\d\/0001$/); assert.equal(s.body.order.tracking.url, "");
  assert.equal((await go("cancelled", { reason: "x" })).status, 409);
  assert.equal((await call("POST", `/api/admin/orders/${id}/refund`, { amount: 100 }, ADMIN)).status, 409, "COD not collected yet");
  assert.equal((await go("delivered", { codCollected: true })).body.order.payStatus, "paid"); assert.equal((await go("placed")).status, 409);
  const me = await as("s1");
  assert.equal((await call("POST", `/api/orders/${id}/return`, { reason: "Too small for me" }, me)).status, 200);
  for (const status of ["approved", "received"]) assert.equal((await call("POST", `/api/admin/orders/${id}/return`, { status }, ADMIN)).status, 200);
  assert.equal(await stock("steps"), 4);
  assert.equal((await call("POST", `/api/admin/orders/${id}/refund`, { amount: 1500 }, ADMIN)).status, 200);
  assert.equal((await call("POST", `/api/admin/orders/${id}/refund`, { amount: 600 }, ADMIN)).status, 400, "more than was paid");
  const b = (await buy("s2", [{ id: "steps", qty: 1 }])).body.order.orderId;
  const two = await Promise.all([1, 2].map(() => call("PATCH", "/api/admin/orders/" + b, { status: "cancelled", reason: "Customer asked" }, ADMIN)));
  assert.deepEqual(two.map((x) => x.status).sort(), [200, 409]); assert.equal(await stock("steps"), 4);
});

test("online refunds: refused ones are undone, unclear ones stay blocked", opt, async () => {
  await make("ref", { stock: 2 });
  const o = await buy("r1", [{ id: "ref", qty: 1 }], { pay: "online" }), id = o.body.order.orderId; await orders.markPaid(o.body.razorpay.orderId, "pay_r");
  const refund = (amount) => call("POST", `/api/admin/orders/${id}/refund`, { amount }, ADMIN);
  refundAnswer = () => ({ status: 400, body: { error: { description: "no balance" } } });
  assert.equal((await refund(400)).status, 502); assert.equal((await M.Order.findOne({ orderId: id })).refunded, 0);
  refundAnswer = () => ({ status: 504, body: {} });
  assert.equal((await refund(400)).status, 502); assert.equal((await M.Order.findOne({ orderId: id })).refunded, 400);
  refundAnswer = () => ({ status: 200, body: { id: "rfnd_1", status: "processed" } });
  assert.equal((await refund(600)).body.order.refunded, 1000);
});

test("customers only see their own orders; every admin route needs a session; team and activity are gone", opt, async () => {
  const id = (await buy("own", [{ id: "kurta-a", qty: 1 }])).body.order.orderId;
  assert.equal((await call("GET", "/api/orders/" + id, undefined, await as("other"))).status, 404);
  assert.equal((await call("GET", "/api/orders/" + id, undefined, await as("own"))).status, 200);
  for (const p of ["products", "orders", "orders/export.csv", "customers", "stats", "settings", "usage", "messages", "subscribers", "reviews", "coupons", "posts", "seo", "collections", "fields", "redirects", "me"]) assert.equal((await call("GET", "/api/admin/" + p)).status, 401, p);
  for (const p of ["users", "activity", "media"]) assert.equal((await call("GET", "/api/admin/" + p, undefined, ADMIN)).status, 404, p);
  await call("PUT", "/api/admin/products/kurta-a", { price: 1100 }, ADMIN); await wait(100);
  const names = (await mongoose.connection.db.listCollections().toArray()).map((c) => c.name);
  assert.ok(!names.includes("oorvani_audit") && !names.includes("oorvani_admins"), "no space is used for them");
});

test("stock has to be entered for a new product; numbers stay right through orders, edits and cancelling", opt, async () => {
  const base = { sizes: ["S", "M"], colours: [{ name: "Red", hex: "#aa0000" }], stock: undefined };
  assert.equal((await make("count", { ...base })).body.code, "NEEDS_STOCK"); assert.equal((await make("count", { stock: undefined })).body.code, "NEEDS_STOCK");
  assert.equal((await make("count", { ...base, variants: [{ color: "Red", size: "S", stock: 3 }] })).body.code, "NEEDS_STOCK", "one size is missing");
  assert.equal((await make("count-later", { ...base, active: false })).status, 201, "a hidden draft may wait");
  assert.equal((await make("count", { ...base, variants: [{ color: "Red", size: "S", stock: 3 }, { color: "Red", size: "M", stock: 0 }] })).status, 201);
  const now = async () => { const p = await M.Product.findOne({ slug: "count" }).lean(); return [p.stock, ...p.variants.map((v) => v.stock)]; }, line = (size, qty) => [{ id: "count", color: "Red", size, qty }];
  assert.deepEqual(await now(), [3, 3, 0]);
  assert.equal((await buy("count-a", line("M", 1))).status, 409, "0 pieces cannot be ordered"); assert.equal((await buy("count-a", line("S", 4))).status, 409, "not more than there are");
  const o = (await buy("count-a", line("S", 2))).body.order; assert.deepEqual(await now(), [1, 1, 0]);
  assert.deepEqual((await call("GET", "/api/products/live?ids=count")).body.items[0].v, [["Red", "S", 1], ["Red", "M", 0]], "the shop sees the same numbers");
  const edit = (S, Mm, seen) => call("PUT", "/api/admin/products/count", { variants: [{ color: "Red", size: "S", stock: S }, { color: "Red", size: "M", stock: Mm }], stockSeen: seen }, ADMIN);
  assert.equal((await edit(9, 9, 3)).status, 409, "an edit based on old numbers is refused"); assert.equal((await edit(5, 2, 1)).status, 200); assert.deepEqual(await now(), [7, 5, 2]);
  await call("PATCH", "/api/admin/orders/" + o.orderId, { status: "cancelled", reason: "test" }, ADMIN); assert.deepEqual(await now(), [9, 7, 2], "a cancelled order gives its pieces back, on top of the edit");
  const h = (await call("GET", "/api/admin/products/count/history", undefined, ADMIN)).body.stock; assert.equal(h.reduce((s, x) => s + x.change, 0), 9, "the history adds up to the stock");
});

test("an online order that was not paid can only be cancelled", opt, async () => {
  await M.Order.collection.insertOne({ orderId: "OV-UNPAID", userId: "x", items: [], total: 10, payMethod: "online", payStatus: "failed", status: "placed", stockReleased: true, createdAt: new Date() });
  const step = (b) => call("PATCH", "/api/admin/orders/OV-UNPAID", b, ADMIN);
  assert.deepEqual((await call("GET", "/api/admin/orders/OV-UNPAID", undefined, ADMIN)).body.next, ["cancelled"]);
  assert.match((await step({ status: "confirmed" })).body.error, /not paid/); assert.equal((await step({ status: "cancelled", reason: "never paid" })).status, 200);
  await M.Order.deleteOne({ orderId: "OV-UNPAID" });
});

test("home page rows: chosen products are kept in order, unknown ones dropped, and the limit holds", opt, async () => {
  const put = (b) => call("PUT", "/api/admin/home", b, ADMIN), slugs = [];
  assert.equal((await call("GET", "/api/admin/home")).status, 401);
  for (let i = 0; i < 9; i++) { slugs.push("row-" + i); await make("row-" + i); }
  assert.equal((await put({ kurtas: { items: slugs } })).status, 400);
  const r = await put({ kurtas: { items: ["row-3", "row-1", "nope", "row-3"] }, sale: { on: false, items: [] }, evil: { items: ["row-1"] } });
  assert.deepEqual(r.body.home.kurtas, { on: true, items: ["row-3", "row-1"] }); assert.equal(r.body.home.sale.on, false); assert.equal(r.body.home.evil, undefined); assert.equal(r.body.home.sarees.on, true);
  assert.deepEqual((await call("GET", "/api/settings")).body.home.kurtas.items, ["row-3", "row-1"]);
});

test("orders outside the delivery area in store.config.js are refused", opt, async () => {
  await make("area", { stock: 9 }); own.delivery = { states: ["Delhi"] };
  const it = [{ id: "area", qty: 1 }], delhi = { ...address, city: "New Delhi", state: "Delhi", pin: "110001" };
  const far = await buy("a1", it); assert.equal(far.status, 400); assert.match(far.body.error, /only in Delhi/);
  assert.match((await buy("a1", it, { address: { ...delhi, pin: "400001" } })).body.error, /This PIN code is in Maharashtra/);
  assert.equal((await buy("a1", it, { address: delhi })).status, 201);
  assert.deepEqual((await call("GET", "/api/settings")).body.delivery.states, ["Delhi"]);
  own.delivery = {};
});

test("coupons, COD limit and shipping are worked out on the server", opt, async () => {
  await make("money", { price: 2000, mrp: 2000, stock: 10 });
  await call("PUT", "/api/admin/coupons/welcome10", { type: "percent", value: 10, usageLimit: 1, minTotal: 500 }, ADMIN);
  own.delivery = { shippingFee: 80, freeShippingMin: 1900 }; own.payments = { codLimit: 1950, codFee: 40 };
  const it = [{ id: "money", qty: 1 }], q = (await call("POST", "/api/orders/quote", { items: it, pay: "cod", coupon: "welcome10" }, await as("c1"))).body;
  assert.equal(q.total, 1920); assert.equal((await buy("c1", it)).status, 400, "above the COD limit without the coupon");
  assert.equal((await buy("c1", it, { coupon: "WELCOME10" })).body.order.total, 1920);
  assert.equal((await buy("c2", it, { coupon: "WELCOME10" })).status, 400);
  own.delivery = {}; own.payments = {};
});

test("contact, newsletter, stock alerts and mail trouble", opt, async () => {
  mails = [];
  assert.equal((await call("POST", "/api/contact", { name: "A", email: "bad", message: "hello there" })).status, 400);
  mailDown = true;
  assert.equal((await call("POST", "/api/contact", { name: "<b>A</b>", email: "a@x.co", message: "hello there" })).status, 201, "a mail failure never blocks the visitor");
  await wait(100); mailDown = false;
  assert.ok((await M.Email.findOne({ type: "contact_ack" })).tries >= 1);
  await M.Email.updateMany({ status: "queued" }, { nextAt: new Date(0) }); await (await import("../src/lib/mail.js")).flushMail();
  assert.ok(mails.some((m) => m.htmlContent.includes("&lt;b&gt;A")));
  assert.equal((await call("GET", "/api/admin/messages", undefined, ADMIN)).body.items.length, 1);
  assert.equal((await call("POST", "/api/subscribers", { email: "N@x.co" })).status, 201);
  assert.equal((await call("POST", "/api/subscribers", { email: "n@x.co" })).body.already, true);
  const { unsubscribeUrl } = await import("../src/lib/mail.js"), path = unsubscribeUrl("n@x.co").replace(/^https?:\/\/[^/]+/, "");
  await call("GET", path); assert.equal((await M.Subscriber.findOne({ email: "n@x.co" })).unsubscribedAt, null);
  assert.equal((await call("POST", path)).status, 200); assert.ok((await M.Subscriber.findOne({ email: "n@x.co" })).unsubscribedAt);
  assert.equal((await call("POST", path.replace(/t=.{4}/, "t=AAAA"))).status, 400);
  await make("soon", { sizes: ["S"], variants: [{ color: "", size: "S", stock: 0 }] });
  assert.equal((await call("POST", "/api/stock-alerts", { slug: "soon", size: "S", email: "w@x.co" })).status, 201);
  await call("PUT", "/api/admin/products/soon", { variants: [{ color: "", size: "S", stock: 2 }] }, ADMIN); await wait(200);
  assert.ok(mails.some((m) => m.to[0].email === "w@x.co")); assert.equal(await M.StockAlert.countDocuments(), 0);
});

test("import can be undone, web address can change, sold products cannot be deleted, stock edits do not overwrite an order", opt, async () => {
  const imp = await call("POST", "/api/admin/products/import", { items: [{ slug: "kurta-a", price: 1200, mrp: 1500 }, { slug: "imp-new", name: "New", category: "kurtas", price: 500, images: ["/a.jpg"], stock: 3 }] }, ADMIN);
  assert.deepEqual([imp.body.upserted, imp.body.modified], [1, 1]);
  assert.equal((await call("POST", "/api/admin/products/import/undo", { id: imp.body.undo }, ADMIN)).status, 200);
  assert.equal((await M.Product.findOne({ slug: "kurta-a" })).price, 1100); assert.equal((await M.Product.findOne({ slug: "imp-new" })).active, false);
  assert.equal((await call("DELETE", "/api/admin/products/kurta-a?hard=1", undefined, ADMIN)).status, 409);
  await call("PUT", "/api/admin/products/kurta-a", { slug: "kurta-b" }, ADMIN);
  assert.equal((await call("GET", "/api/products/kurta-a")).body.moved, "/product/kurta-b");
  const seen = await stock("kurta-b"); await buy("z", [{ id: "kurta-b", qty: 1 }]);
  assert.equal((await call("PUT", "/api/admin/products/kurta-b", { stock: 50, colours: [], sizes: [], stockSeen: seen }, ADMIN)).status, 409);
  const bulk = await call("POST", "/api/admin/products/bulk", { slugs: ["kurta-b", "steps"], action: "percent", value: -10 }, ADMIN);
  assert.equal(bulk.body.done, 2); assert.equal((await M.Product.findOne({ slug: "kurta-b" })).price, 990);
});

test("reviews need a delivered order; dashboard and customers count only real money; PIN works offline", opt, async () => {
  const H = await as("s1"), rv = { slug: "steps", rating: 5, text: "Lovely fabric and fit" };
  assert.equal((await call("POST", "/api/reviews", rv, H)).status, 403, "it was returned");
  const st = (await call("GET", "/api/admin/stats?days=7", undefined, ADMIN)).body;
  const real = (await M.Order.find({ payStatus: { $in: ["paid", "cod"] }, status: { $nin: ["cancelled", "payment_pending"] } }).lean()).reduce((s, o) => s + o.total, 0);
  assert.equal(st.gross.t, real); assert.equal(st.series.reduce((s, d) => s + d.t, 0), real); assert.ok(st.low.length);
  assert.equal((await call("GET", "/api/admin/customers?q=asha", undefined, ADMIN)).status, 200);
  assert.equal((await call("GET", "/api/pincode/110001")).body.city, "Delhi"); assert.equal((await call("GET", "/api/pincode/400001")).body.state, "Maharashtra");
  await call("PUT", "/api/me", { cart: [{ id: "x", qty: 99 }], wish: ["a", "a"] }, H);
  assert.deepEqual((await call("GET", "/api/me", undefined, H)).body, { addresses: [], cart: [{ id: "x", color: "", size: "", qty: 10 }], wish: ["a"] });
  const u = (await call("GET", "/api/admin/usage", undefined, ADMIN)).body; assert.ok(u.usedMb >= 0 && u.budgetMb === 250);
  const page = (await call("GET", "/api/admin/orders", undefined, ADMIN)).body; assert.equal(page.orders.length, Math.min(25, page.total));
  assert.match((await call("GET", "/api/admin/orders/export.csv", undefined, ADMIN)).body, /Asha Rao/);
});
