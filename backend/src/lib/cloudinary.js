import crypto from "node:crypto";

// Images live in Cloudinary (free tier), not MongoDB, so the 512 MB database stays for products, orders and posts.
const cfg = () => ({ cloud: process.env.CLOUDINARY_CLOUD_NAME || "", key: process.env.CLOUDINARY_API_KEY || "", secret: process.env.CLOUDINARY_API_SECRET || "" });
export const cloudinaryReady = () => { const c = cfg(); return !!(c.cloud && c.key && c.secret); };

/** Cloudinary signature: sorted "k=v" pairs joined with &, secret appended, SHA-1. */
export function signParams(params, secret) {
  const s = Object.keys(params).filter((k) => params[k] !== "" && params[k] != null).sort().map((k) => `${k}=${params[k]}`).join("&");
  return crypto.createHash("sha1").update(s + secret).digest("hex");
}

/** Uploads a data URL and returns an optimised delivery URL (automatic format and quality). */
export async function uploadImage(dataUrl, folder = "oorvani") {
  const c = cfg();
  const timestamp = Math.floor(Date.now() / 1000);
  const form = new FormData();
  form.set("file", dataUrl);
  form.set("api_key", c.key);
  form.set("timestamp", String(timestamp));
  form.set("folder", folder);
  form.set("signature", signParams({ folder, timestamp }, c.secret));
  const res = await fetch(`https://api.cloudinary.com/v1_1/${c.cloud}/image/upload`, { method: "POST", body: form });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.secure_url) throw Object.assign(new Error(j.error?.message || "Cloudinary rejected the upload."), { status: 502 });
  return { url: j.secure_url.replace("/upload/", "/upload/f_auto,q_auto/"), bytes: j.bytes };
}
