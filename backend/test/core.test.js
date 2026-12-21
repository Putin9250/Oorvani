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
  assert.equal((await fetch(base + "/health")).status, 200);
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
  const token = await adminLogin(" ADMIN@test.com ", "pw-123");
  assert.ok(token);
  const srv = (await import("../src/app.js")).createApp().listen(0);
  const base = `http://127.0.0.1:${srv.address().port}/api/admin`;
  assert.equal((await fetch(base + "/ping", { headers: { Authorization: "Bearer " + token } })).status, 200);
  assert.equal((await fetch(base + "/ping", { headers: { Authorization: "Bearer x.y.z" } })).status, 401);
  assert.equal((await fetch(base + "/ping", { headers: { "x-admin-key": "test-admin-key" } })).status, 200);
  const bad = await fetch(base + "/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "admin@test.com", password: "no" }) });
  assert.equal(bad.status, 401);
  const good = await fetch(base + "/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "admin@test.com", password: "pw-123" }) });
  assert.equal(good.status, 200); assert.ok((await good.json()).token);
  srv.close();
});

import { sanitizeHtml } from "../src/lib/sanitize.js";
test("blog HTML is sanitised", () => {
  const out = sanitizeHtml('<h2 onclick="x()">Hi</h2><script>alert(1)</script><a href="javascript:alert(1)">bad</a><a href="https://a.com">ok</a><img src="x" onerror="y()"><p>a < b</p>');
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


test("Variant stock grid: even split, kept numbers, dropped combinations", async () => {
  const { rebuildVariants, totalStock, withVariants } = await import("../src/lib/variants.js");
  const cols = [{ name: "Ivory" }, { name: "Sage" }], sizes = ["M", "L"];
  const split = rebuildVariants(cols, sizes, [], 10);
  assert.equal(split.length, 4); assert.equal(totalStock(split), 10);
  const kept = rebuildVariants(cols, sizes, [{ color: "Ivory", size: "M", stock: 3 }, { color: "Gone", size: "M", stock: 9 }], 0);
  assert.deepEqual(kept.map((v) => v.stock), [3, 0, 0, 0]);
  assert.deepEqual(rebuildVariants([], [], [], 7), [{ color: "", size: "", stock: 7 }]);
  const set = withVariants({ colours: cols, variants: [{ color: "Sage", size: "L", stock: 5 }] }, { sizes, stock: 1 });
  assert.equal(set.stock, 5);
  assert.equal(withVariants({ active: false }, { stock: 4 }).variants, undefined);
});
