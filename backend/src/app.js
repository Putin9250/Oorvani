import express from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import { config } from "./config.js";
import products from "./routes/products.js";
import orders, { razorpayWebhook } from "./routes/orders.js";
import { FieldDef } from "./models/FieldDef.js";
import admin from "./routes/admin.js";
import content from "./routes/content.js";
import publicRoutes from "./routes/public.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1); // Render sits behind a proxy
  app.set("query parser", "simple"); // ?a[$gt]=1 stays plain text and can never become a database operator
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins, allowedHeaders: ["Content-Type", "Authorization"], maxAge: 86400 }));
  // The signature is made from the exact bytes Razorpay sent, so this route must come before the JSON parser.
  app.post("/api/webhooks/razorpay", express.raw({ type: "*/*", limit: "200kb" }), razorpayWebhook);
  app.use("/api/admin/products/import", express.json({ limit: "3mb" }));
  app.use("/api/admin/posts", express.json({ limit: "500kb" }));
  app.use(express.json({ limit: "100kb" }));
  app.use((req, _res, next) => { if (!req.body || typeof req.body !== "object") req.body = {}; next(); });

  app.get("/api/live", (_req, res) => res.json({ ok: true })); // Render's own check: only "is the process up", so a short database hiccup never restarts the server
  // One address for an uptime check: opening it through the storefront (/api/health) wakes both services.
  app.get("/api/health", async (_req, res) => {
    let db = false;
    try { if (mongoose.connection.readyState === 1) { await mongoose.connection.db.command({ ping: 1 }, { timeoutMS: 4000 }); db = true; } } catch { /* reported below */ }
    res.set("Cache-Control", "no-store").status(db ? 200 : 503).json({ ok: db, db });
  });
  app.use("/api", rateLimit({ windowMs: 60_000, limit: 400, standardHeaders: true, legacyHeaders: false, skip: (req) => req.path.startsWith("/media/"), message: { error: "Too many requests. Please wait a minute." } })); // photos are not counted: one page can show twenty

  app.use("/api/products", products);
  app.get("/api/fields", async (_q, res, n) => { try { res.json({ items: await FieldDef.find({ showOnPdp: true }).sort({ order: 1, createdAt: 1 }).lean() }); } catch (e) { n(e); } });
  app.use("/api/orders", orders);
  app.use("/api/admin", (_q, res, next) => { res.set("Cache-Control", "no-store"); next(); }, admin);
  app.use("/api", content);
  app.use("/api", publicRoutes);

  app.use("/api", (_req, res) => res.status(404).json({ error: "Not found" }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    const status = err.status || (["ValidationError", "CastError"].includes(err.name) ? 400 : err.code === 11000 ? 409 : 500);
    if (status >= 500 && !err.status) console.error(err);
    const msg = err.status === undefined && status === 409 ? "That already exists." : err.type === "entity.parse.failed" ? "The request could not be read." : err.name === "CastError" ? "Not found." : err.message;
    res.status(status).json({ error: status >= 500 && !err.status ? "Something went wrong. Please try again." : msg, ...(err.extra || {}) });
  });
  return app;
}
