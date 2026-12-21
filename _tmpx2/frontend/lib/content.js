import fs from "node:fs";
import path from "node:path";

const dir = path.join(process.cwd(), "content");
const cache = new Map();

/** Loads a page fragment generated from the storefront HTML. key: "home", "about", "product__slug", "blog__slug". */
export function getPage(key) {
  if (cache.has(key)) return cache.get(key);
  const file = path.join(dir, `${key}.json`);
  const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
  cache.set(key, data);
  return data;
}

export function listKeys(prefix = "") {
  return fs.readdirSync(dir).filter((f) => f.endsWith(".json") && !f.startsWith("_") && f.startsWith(prefix)).map((f) => f.slice(0, -5));
}

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

export function pageMetadata(p) {
  if (!p) return {};
  return {
    title: p.title,
    description: p.description || undefined,
    robots: p.robots || undefined,
    alternates: { canonical: p.route },
    openGraph: { title: p.title, description: p.description || undefined, url: p.route, siteName: "Oorvani", type: "website" },
  };
}
