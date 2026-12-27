import { test, before } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, createHmac } from "node:crypto";
import { SignJWT, importPKCS8 } from "jose";

// Test-only keys and secrets: nothing real.
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
process.env.CLERK_JWT_KEY = publicKey.export({ type: "spki", format: "pem" });
process.env.CLERK_ISSUER = "https://test.clerk.accounts.dev";
process.env.RAZORPAY_KEY_SECRET = "test_secret";
process.env.STOREFRONT_ADMIN_KEY = "test-admin-key";

let verifyClerkToken, verifySignature, cleanAddress, createApp;
before(async () => {
  ({ verifyClerkToken } = await import("../src/lib/auth.js"));
  ({ verifySignature } = await import("../src/lib/razorpay.js"));
  ({ cleanAddress } = await import("../src/lib/pricing.js"));
  ({ createApp } = await import("../src/app.js"));
});

const sign = async (claims, iss = process.env.CLERK_ISSUER) =>
  new SignJWT(claims).setProtectedHeader({ alg: "RS256" }).setSubject("user_123").setIssuer(iss).setExpirationTime("5m")
    .sign(await importPKCS8(privateKey.export({ type: "pkcs8", format: "pem" }), "RS256"));

test("Clerk token: valid token returns user id", async () => assert.equal(await verifyClerkToken(await sign({})), "user_123"));
test("Clerk token: wrong issuer / garbage rejected", async () => {
  assert.equal(await verifyClerkToken(await sign({}, "https://evil.example")), null);
  assert.equal(await verifyClerkToken("not.a.jwt"), null);
});

test("Razorpay signature", () => {
  const sig = createHmac("sha256", "test_secret").update("order_1|pay_1").digest("hex");
  assert.equal(verifySignature({ orderId: "order_1", paymentId: "pay_1", signature: sig }), true);
  assert.equal(verifySignature({ orderId: "order_1", paymentId: "pay_2", signature: sig }), false);
});

test("Address validation", () => {
  const ok = { name: "A", phone: "9876543210", line1: "x", city: "Delhi", state: "Delhi", pin: "110001" };
  assert.equal(cleanAddress(ok).pin, "110001");
  assert.throws(() => cleanAddress({ ...ok, phone: "123" }), /mobile/);
  assert.throws(() => cleanAddress({ ...ok, pin: "12" }), /PIN/);
});

test("HTTP: health, admin guard, unknown route", async () => {
  const srv = createApp().listen(0);
  const base = `http://127.0.0.1:${srv.address().port}/api`;
  assert.equal((await fetch(base + "/live")).status, 200);
  assert.equal((await fetch(base + "/health")).status, 503, "no database here");
  assert.equal((await fetch(base + "/admin/products")).status, 401);
  assert.equal((await fetch(base + "/admin/products", { headers: { "x-admin-key": "wrong" } })).status, 401);
  assert.equal((await fetch(base + "/orders/mine")).status, 401);
  assert.equal((await fetch(base + "/nope")).status, 404);
  srv.close();
});

test("Admin email/password login", async () => {
  process.env.ADMIN_EMAIL = "Admin@Test.com"; process.env.ADMIN_PASSWORD = "pw-123";
  const mod = await import("../src/config.js");
  mod.config.adminEmail = "admin@test.com"; mod.config.adminPassword = "pw-123";
  const { adminLogin } = await import("../src/lib/auth.js");
  assert.equal(await adminLogin("admin@test.com", "bad"), null);
  assert.ok((await adminLogin(" ADMIN@test.com ", "pw-123")).token);
  const srv = (await import("../src/app.js")).createApp().listen(0);
  const base = `http://127.0.0.1:${srv.address().port}/api/admin`;
  const post = (path, body, headers = {}) => fetch(base + path, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
  assert.equal((await fetch(base + "/ping", { headers: { Authorization: "Bearer x.y.z" } })).status, 401);
  assert.equal((await fetch(base + "/ping", { headers: { "x-admin-key": "test-admin-key" } })).status, 200);
  const good = await post("/login", { email: "admin@test.com", password: "pw-123" });
  assert.equal(good.status, 200);
  const cookie = good.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/i); assert.match(cookie, /SameSite=Strict/i);
  const me = { cookie: cookie.split(";")[0] };
  assert.equal((await fetch(base + "/ping", { headers: me })).status, 200);
  assert.equal((await post("/fields", {}, me)).status, 403, "a cookie alone is not enough to change something");
  for (let i = 0; i < 5; i++) assert.equal((await post("/login", { email: "admin@test.com", password: "no" })).status, 401);
  assert.equal((await post("/login", { email: "admin@test.com", password: "no" })).status, 429, "sixth wrong try");
  mod.config.adminPassword = "changed-now";
  assert.equal((await fetch(base + "/ping", { headers: me })).status, 401, "a new password signs out old sessions");
  srv.close();
});

test("a simple admin password is refused on the live site unless ALLOW_WEAK_ADMIN=1", async () => {
  const { config } = await import("../src/config.js"), { mainAccountProblem } = await import("../src/lib/auth.js"), keep = { ...config };
  Object.assign(config, { adminEmail: "admin@oorvani2.com", adminPassword: "password2", adminPasswordHash: "", adminKey: "short-key", allowWeakAdmin: false });
  assert.ok(mainAccountProblem());
  config.allowWeakAdmin = true; assert.equal(mainAccountProblem(), "");
  config.adminKey = ""; assert.match(mainAccountProblem(), /STOREFRONT_ADMIN_KEY/, "a signing key is still needed");
  Object.assign(config, keep);
});

import { sanitizeHtml } from "../src/lib/sanitize.js";
test("blog HTML is sanitised", () => {
  const out = sanitizeHtml('<h2 onclick="x()">Hi</h2><script>alert(1)</script><a href="javascript:alert(1)">bad</a><a href="https://a.com">ok</a><img src="x" onerror="y()"><p>a < b</p><img src=x onerror=alert(1)><scr<script>ipt>alert(1)</script>');
  assert.ok(!/script|onclick|onerror|javascript:/i.test(out), out);
  assert.ok(out.includes('<h2>Hi</h2>') && out.includes('href="https://a.com"') && out.includes("a &lt; b"));
});

import { Order } from "../src/models/Order.js";
test("an order with a full address passes model validation", () => {
  const o = new Order({ orderId: "OV1", items: [{ slug: "a", name: "A", price: 10, mrp: 20, qty: 1 }], total: 10, payMethod: "cod", address: { name: "A", phone: "9876543210", email: "a@b.com", line1: "1 St", city: "Mumbai", state: "MH", pin: "400001", type: "Home" } });
  assert.equal(o.validateSync(), undefined);
  assert.equal(o.address.type, "Home");
});

test("placing an order needs a signed-in customer", async () => {
  const { createApp } = await import("../src/app.js");
  const s = createApp().listen(0);
  const r = await fetch(`http://127.0.0.1:${s.address().port}/api/orders`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  s.close();
  assert.equal(r.status, 401);
});


test("Stock per option: numbers are kept, never guessed", async () => {
  const { rebuildVariants, withVariants } = await import("../src/lib/variants.js");
  const cols = [{ name: "Ivory" }, { name: "Sage" }], sizes = ["M", "L"];
  const kept = rebuildVariants(cols, sizes, [{ color: "Ivory", size: "M", stock: 3 }, { color: "Gone", size: "M", stock: 9 }]);
  assert.deepEqual(kept.map((v) => v.stock), [3, 0, 0, 0]);
  assert.equal(withVariants({ colours: cols, variants: [{ color: "Sage", size: "L", stock: 5 }] }, { sizes, stock: 1 }).stock, 5);
  assert.deepEqual(withVariants({ colours: cols, sizes, stock: 10 }, null).variants, [], "only a total is known");
  assert.equal(withVariants({ colours: cols, sizes, stock: 10 }, null).stock, 10);
  assert.deepEqual(withVariants({ colours: [], sizes: [], stock: 7 }, null).variants, [{ color: "", size: "", stock: 7 }]);
  assert.equal(withVariants({ stock: 99 }, { stock: 5, variants: [{ color: "", size: "M", stock: 5 }] }).stock, undefined, "a total cannot overrule the sizes");
});

test("Prices: size prices are checked and wrong ones ignored", async () => {
  const { assertPrices, priceFor } = await import("../src/lib/prices.js");
  const p = { price: 4490, mrp: 6490, sizePrices: [{ size: "S", price: 111, mrp: 11 }] };
  assert.throws(() => assertPrices(p), /lower than the selling price/);
  assert.deepEqual(priceFor(p, "S"), { price: 4490, mrp: 6490 });
  assert.throws(() => assertPrices({ price: 1000, sizePrices: [{ size: "S", price: 100, mrp: 0 }] }), /confirm/);
  assertPrices({ price: 1000, sizePrices: [{ size: "S", price: 100, mrp: 0 }] }, true);
});

test("Passwords: weak ones refused, hashes verified", async () => {
  const { weakReason, hashPassword, verifyPassword } = await import("../src/lib/passwords.js");
  for (const w of ["", "short", "Admin@123456789012", "password1234567", "aaaaaaaaaaaaaaaaaa"]) assert.ok(weakReason(w, 16), w);
  assert.equal(weakReason("violet-Kettle-93-harbour", 16), "");
  const h = hashPassword("violet-Kettle-93-harbour");
  assert.ok(verifyPassword("violet-Kettle-93-harbour", h)); assert.ok(!verifyPassword("nope", h));
});

test("Invoice maths: same state, other state, amount in words", async () => {
  const { buildLines, inWords, financialYear } = await import("../src/lib/invoice.js");
  const order = { discount: 100, address: { state: "delhi" }, items: [{ name: "A", price: 1050, qty: 2, gstRate: 5, hsn: "6204" }, { name: "B", price: 1000, qty: 1, gstRate: 12 }] };
  const same = buildLines(order, { gstin: "07AAAAA0000A1Z5", state: "Delhi" });
  assert.equal(Math.round((same.taxable + same.tax) * 100) / 100, 3000);
  assert.equal(Math.round((same.cgst + same.sgst) * 100) / 100, same.tax); assert.equal(same.igst, 0); assert.ok(same.showTax);
  const other = buildLines(order, { gstin: "27AAAAA0000A1Z5", state: "Maharashtra" });
  assert.equal(other.igst, other.tax); assert.equal(other.cgst, 0);
  assert.equal(inWords(123456), "Rupees One Lakh Twenty Three Thousand Four Hundred Fifty Six Only");
  assert.equal(financialYear(new Date("2027-03-31T18:00:00Z")), "2026-27"); assert.equal(financialYear(new Date("2027-03-31T19:00:00Z")), "2027-28");
});

test("payments: how the customer paid is put in words, and customers see their own payment ID and refund reference", async () => {
  const { payWay } = await import("../src/lib/razorpay.js"), { customerView } = await import("../src/lib/orders.js");
  assert.deepEqual(payWay({ method: "upi", vpa: "asha@okhdfc" }), { method: "UPI", detail: "asha@okhdfc" });
  assert.deepEqual(payWay({ method: "card", card: { network: "Visa", type: "credit", last4: "1111" } }), { method: "Card", detail: "Visa credit •••• 1111" });
  assert.deepEqual(payWay({ method: "netbanking", bank: "HDFC" }), { method: "Net banking", detail: "HDFC" });
  const v = customerView({ orderId: "OV1", status: "cancelled", payMethod: "online", payStatus: "paid", items: [], total: 500, razorpay: { orderId: "order_1", paymentId: "pay_1", method: "UPI", detail: "a@b" }, refunds: [{ refundId: "rfnd_9", amount: 500, method: "razorpay", status: "processed", by: "owner", note: "secret" }, { refundId: "uuid-x", amount: 1, method: "manual", status: "processed" }], notes: [{ text: "team only" }] });
  assert.deepEqual(v.payment, { id: "pay_1", method: "UPI", detail: "a@b" });
  assert.equal(v.razorpay, undefined); assert.equal(v.notes, undefined);
  assert.deepEqual(v.refunds.map((r) => r.ref), ["rfnd_9", ""]); assert.equal(v.refunds[0].note, undefined);
  assert.equal(customerView({ orderId: "OV2", payMethod: "cod", payStatus: "cod", items: [], total: 1 }).payment, undefined);
});
