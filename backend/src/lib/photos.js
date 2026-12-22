import { createHash, createHmac, randomBytes } from "node:crypto";
import { config } from "../config.js";
import { httpError } from "./http.js";

// Photos live in Cloudinary or in an S3 bucket, never in the database. The browser sends them there directly; this server only signs the upload.
const c = config.cloudinary, s3 = config.s3;
export const photoStore = () => (c.cloud && c.key && c.secret ? "cloudinary" : s3.bucket && s3.region && s3.key && s3.secret ? "s3" : "");
const base = s3.publicUrl || (s3.bucket && s3.region ? `https://${s3.bucket}.s3.${s3.region}.amazonaws.com` : "");

// https://res.cloudinary.com/..., a bucket address, a CloudFront address, or the address set as S3_PUBLIC_URL.
const KNOWN = /^https:\/\/(res\.cloudinary\.com|([a-z0-9.-]+\.)?s3[.-]([a-z0-9-]+\.)*amazonaws\.com|[a-z0-9]+\.cloudfront\.net)\/[^\s"'<>]+$/i;
export const PHOTO_RULE = "Photos must be Cloudinary or S3 links that start with https://, or a path on this site.";
export function okImage(u) {
  if (/^\/(?!\/)[^"'<>]+$/.test(u)) return true;
  return !/[?&]x-amz-/i.test(u) && (KNOWN.test(u) || (!!base && u.startsWith(base + "/") && !/[\s"'<>]/.test(u))); // a link with X-Amz- in it stops working after a while
}

const hmac = (k, v) => createHmac("sha256", k).update(v).digest(), sha = (v) => createHash("sha256").update(v).digest("hex");
const enc = (v) => encodeURIComponent(v).replace(/[!'()*]/g, (x) => "%" + x.charCodeAt(0).toString(16).toUpperCase());
/** A signed S3 address that allows one request for a short time (AWS Signature Version 4). */
export function presign({ method = "PUT", host, path, region, key, secret, headers = {}, expires = 300, now = new Date() }) {
  const at = now.toISOString().replace(/[-:]|\.\d{3}/g, ""), day = at.slice(0, 8), scope = `${day}/${region}/s3/aws4_request`, all = { ...headers, host }, names = Object.keys(all).sort(), signed = names.join(";");
  const q = Object.entries({ "X-Amz-Algorithm": "AWS4-HMAC-SHA256", "X-Amz-Credential": `${key}/${scope}`, "X-Amz-Date": at, "X-Amz-Expires": expires, "X-Amz-SignedHeaders": signed }).map(([k, v]) => `${enc(k)}=${enc(v)}`).sort().join("&");
  const request = [method, path, q, ...names.map((n) => `${n}:${all[n]}`), "", signed, "UNSIGNED-PAYLOAD"].join("\n");
  const sign = ["s3", "aws4_request"].reduce(hmac, hmac(hmac("AWS4" + secret, day), region));
  return `https://${host}${path}?${q}&X-Amz-Signature=${hmac(sign, ["AWS4-HMAC-SHA256", at, scope, sha(request)].join("\n")).toString("hex")}`;
}

/** What the browser needs to send one photo. For S3 it sends two sizes, because S3 cannot make small copies itself. */
export function signUpload(type) {
  const where = photoStore();
  if (where === "cloudinary") {
    const p = { allowed_formats: "jpg,png,webp", folder: "oorvani", timestamp: Math.floor(Date.now() / 1000) };
    const signature = createHash("sha1").update(Object.keys(p).sort().map((k) => `${k}=${p[k]}`).join("&") + c.secret).digest("hex");
    return { kind: where, url: `https://api.cloudinary.com/v1_1/${encodeURIComponent(c.cloud)}/image/upload`, fields: { ...p, api_key: c.key, signature } };
  }
  if (where === "s3") {
    const ext = { "image/webp": "webp", "image/jpeg": "jpg" }[type];
    if (!ext) throw httpError(400, "Use a JPG, PNG or WebP photo.");
    const name = `/oorvani/${new Date().toISOString().slice(0, 7).replace("-", "")}${randomBytes(9).toString("hex")}`, headers = { "cache-control": "public, max-age=31536000, immutable", "content-type": type };
    const put = (w) => presign({ host: `${s3.bucket}.s3.${s3.region}.amazonaws.com`, path: `${name}-${w}.${ext}`, region: s3.region, key: s3.key, secret: s3.secret, headers });
    return { kind: where, puts: [put(1200), put(480)], headers, address: `${base}${name}-1200.${ext}` };
  }
  throw httpError(400, "Photo upload is not connected yet. Add your Cloudinary or S3 keys to backend/.env, or paste a photo link.");
}
