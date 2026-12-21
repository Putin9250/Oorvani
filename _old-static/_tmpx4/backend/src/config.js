// All configuration comes from environment variables (see .env.example). Nothing secret is hard-coded.
const pem = (v) => (v || "").replace(/\\n/g, "\n").trim();

export const config = {
  port: Number(process.env.PORT) || 5000,
  mongoUrl: process.env.MONGO_URL || "",
  // Comma-separated list of allowed browser origins, e.g. "http://localhost:3000,https://shop.example.com"
  corsOrigins: (process.env.CORS_ORIGIN || "http://localhost:3000").split(",").map((s) => s.trim()).filter(Boolean),
  razorpay: { keyId: process.env.RAZORPAY_KEY_ID || "", keySecret: process.env.RAZORPAY_KEY_SECRET || "" },
  adminKey: process.env.STOREFRONT_ADMIN_KEY || "",
  adminEmail: (process.env.ADMIN_EMAIL || "").trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || "",
  clerk: { issuer: (process.env.CLERK_ISSUER || "").replace(/\/$/, ""), jwtKey: pem(process.env.CLERK_JWT_KEY) },
};

export function missingConfig() {
  const miss = [];
  if (!config.mongoUrl) miss.push("MONGO_URL");
  if (!config.razorpay.keyId) miss.push("RAZORPAY_KEY_ID");
  if (!config.razorpay.keySecret) miss.push("RAZORPAY_KEY_SECRET");
  if (!config.adminKey) miss.push("STOREFRONT_ADMIN_KEY");
  if (!config.clerk.issuer) miss.push("CLERK_ISSUER");
  if (!config.clerk.jwtKey) miss.push("CLERK_JWT_KEY");
  return miss;
}
