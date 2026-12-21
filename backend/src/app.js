import express from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { config } from "./config.js";
import products from "./routes/products.js";
import orders from "./routes/orders.js";
import { FieldDef } from "./models/FieldDef.js";
import admin from "./routes/admin.js";
import content from "./routes/content.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1); // Render sits behind a proxy
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins, allowedHeaders: ["Content-Type", "Authorization", "x-admin-key"] }));
  app.use("/api/admin/products/import", express.json({ limit: "3mb" }));
  app.use("/api/admin/media", express.json({ limit: "4mb" })); // photo uploads (base64)
  app.use(express.json({ limit: "100kb" }));
  app.use("/api", rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));

  app.get("/api/health", (_req, res) => res.json({ ok: true }));
  app.use("/api/products", products);
  app.get("/api/fields", async (_q, res, n) => { try { res.json({ items: await FieldDef.find({ showOnPdp: true }).sort({ order: 1, createdAt: 1 }).lean() }); } catch (e) { n(e); } });
  app.use("/api", content);
  app.use("/api/orders", orders);
  app.use("/api/admin", admin);

  app.use("/api", (_req, res) => res.status(404).json({ error: "Not found" }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    const status = err.status || (err.name === "ValidationError" ? 400 : err.code === 11000 ? 409 : 500);
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? "Something went wrong. Please try again." : err.message });
  });
  return app;
}
