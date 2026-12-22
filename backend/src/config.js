// All configuration comes from environment variables (see .env.example). Nothing secret is hard-coded.
const env = process.env;
const pem = (v) => (v || "").replace(/\\n/g, "\n").trim();
const corsOrigins = (env.CORS_ORIGIN || "http://localhost:3000").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);

export const config = {
  production: env.NODE_ENV === "production" || !!env.RENDER,
  port: Number(env.PORT) || 5000,
  mongoUrl: env.MONGO_URL || "",
  // The space you want to stay under, shown as a gauge on the admin dashboard.
  dbBudgetMb: Number(env.DB_BUDGET_MB) || 250,
  // Comma-separated list of allowed browser origins, e.g. "http://localhost:3000,https://shop.example.com"
  corsOrigins,
  // Public address of the storefront, used for links inside emails.
  webUrl: (env.WEB_URL || corsOrigins.find((o) => /^https:/.test(o)) || corsOrigins[0] || "").replace(/\/$/, ""),
  razorpay: { keyId: env.RAZORPAY_KEY_ID || "", keySecret: env.RAZORPAY_KEY_SECRET || "", webhookSecret: env.RAZORPAY_WEBHOOK_SECRET || "" },
  adminKey: env.STOREFRONT_ADMIN_KEY || "",
  adminEmail: (env.ADMIN_EMAIL || "").trim().toLowerCase(),
  adminPassword: env.ADMIN_PASSWORD || "",
  adminPasswordHash: env.ADMIN_PASSWORD_HASH || "",
  // 1 = allow a short or simple admin password on the live site too (for testing and demos). Remove it before real customers arrive.
  allowWeakAdmin: env.ALLOW_WEAK_ADMIN === "1",
  clerk: { issuer: (env.CLERK_ISSUER || "").replace(/\/$/, ""), jwtKey: pem(env.CLERK_JWT_KEY) },
  cloudinary: { cloud: env.CLOUDINARY_CLOUD_NAME || "", key: env.CLOUDINARY_API_KEY || "", secret: env.CLOUDINARY_API_SECRET || "" },
  s3: { bucket: env.S3_BUCKET || "", region: env.S3_REGION || "", key: env.S3_ACCESS_KEY_ID || "", secret: env.S3_SECRET_ACCESS_KEY || "", publicUrl: (env.S3_PUBLIC_URL || "").replace(/\/$/, "") },
  // Email goes out over HTTPS (Render's free plan blocks SMTP ports). Set one of the two keys and MAIL_FROM.
  mail: { brevo: env.BREVO_API_KEY || "", resend: env.RESEND_API_KEY || "", from: env.MAIL_FROM || "", notify: env.NOTIFY_EMAIL || "" },
};

export const mailEnabled = () => !!((config.mail.brevo || config.mail.resend) && config.mail.from);

export function missingConfig() {
  const miss = [];
  if (!config.mongoUrl) miss.push("MONGO_URL");
  if (!config.razorpay.keyId) miss.push("RAZORPAY_KEY_ID");
  if (!config.razorpay.keySecret) miss.push("RAZORPAY_KEY_SECRET");
  if (!config.adminKey) miss.push("STOREFRONT_ADMIN_KEY");
  if (!config.adminEmail) miss.push("ADMIN_EMAIL");
  if (!config.adminPassword && !config.adminPasswordHash) miss.push("ADMIN_PASSWORD_HASH (or ADMIN_PASSWORD)");
  if (!config.clerk.issuer) miss.push("CLERK_ISSUER");
  if (!config.clerk.jwtKey) miss.push("CLERK_JWT_KEY");
  return miss;
}
/** Extras. Without them the shop still works, in a simpler way. */
export function optionalConfig() {
  const c = config.cloudinary, s = config.s3, out = [];
  if (!config.razorpay.webhookSecret) out.push("RAZORPAY_WEBHOOK_SECRET (payments are checked every 2 minutes instead)");
  if (!(c.cloud && c.key && c.secret) && !(s.bucket && s.region && s.key && s.secret)) out.push("CLOUDINARY_* or S3_* (photos are added by pasting links)");
  if (!mailEnabled()) out.push("BREVO_API_KEY or RESEND_API_KEY with MAIL_FROM (no emails are sent)");
  return out;
}
