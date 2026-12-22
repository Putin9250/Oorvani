import fs from "node:fs";
import path from "node:path";
import { esc } from "./site";

const pub = path.join(process.cwd(), "public"), seen = new Map();
const exists = (rel) => { if (!seen.has(rel)) seen.set(rel, fs.existsSync(path.join(pub, rel))); return seen.get(rel); };
const WIDTHS = [220, 440, 880];

/** Stored image value -> address for the browser. The old "Prouct Image" folder is now "product-images". */
export function imgUrl(u) {
  if (!u) return "";
  if (/^https?:/i.test(u)) return u;
  let p = "/" + String(u).replace(/^\/+/, "");
  try { p = decodeURI(p); } catch { /* keep as it is */ }
  p = p.replace(/^\/Prouct Image\/(.+)\.png$/i, "/product-images/$1-png.jpg").replace(/^\/Prouct Image\//i, "/product-images/");
  return encodeURI(p);
}
/** False when a photo stored on this site is missing. Links to other sites cannot be checked here. */
export const imgWorks = (u) => { const x = imgUrl(u); return !!x && (/^https?:/i.test(x) || x.startsWith("/api/media/") || exists(decodeURI(x))); };

/** The same photo at a smaller size: Cloudinary resizes on request, photos on this site have ready-made copies. */
const PAIR = /^(https:\/\/.+)-1200\.(webp|jpg)$/; // photos sent to S3 from the admin have a 480 pixel copy beside them
export function sized(u, w) {
  const x = imgUrl(u), c = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/i.exec(x);
  if (c) return /^[a-z]{1,3}_[^/]*\//i.test(c[2]) && /(^|,)w_\d/.test(c[2].split("/")[0]) ? x : `${c[1]}f_auto,q_auto,c_limit,w_${w}/${c[2]}`;
  if (!c && w <= 480 && PAIR.test(x)) return x.replace(PAIR, "$1-480.$2");
  const m = /^(\/product-images\/.+)\.(jpe?g|png)$/i.exec(x), small = m && `${m[1]}-${WIDTHS.find((k) => k >= w) || 880}.webp`;
  return small && exists(decodeURI(small)) ? small : x;
}
export function imgTag(u, { alt = "", sizes = "100vw", cls = "", eager = false, attrs = "", max = 880 } = {}) {
  const x = imgUrl(u); if (!x) return "";
  const set = !/res\.cloudinary/.test(x) && PAIR.test(x) ? [[sized(u, 480), 480], ...(max > 480 ? [[x, 1200]] : [])] : WIDTHS.concat(/cloudinary/.test(x) && max > 880 ? [max] : []).filter((w) => w <= max).map((w) => [sized(u, w), w]).filter(([s], i, a) => s !== x && a.findIndex(([t]) => t === s) === i);
  return `<img${cls ? ` class="${cls}"` : ""} src="${esc(sized(u, 440))}"${set.length > 1 ? ` srcset="${esc(set.map(([s, w]) => `${s} ${w}w`).join(", "))}" sizes="${esc(sizes)}"` : ""} alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"${attrs ? " " + attrs : ""}>`;
}
/** Upgrades plain photo tags inside fixed page content to small, responsive ones. A data-src (the second photo of a card) is left alone: it loads on hover. */
export const upgradeImgs = (html, sizes) => html.replace(/<img ([^>]*?)(?<![\w-])src="(\/product-images\/[^"]+)"([^>]*)>/g, (_m, a, src, b) => {
  const at = a + b, get = (k) => new RegExp(`${k}="([^"]*)"`).exec(at)?.[1] || "";
  return imgTag(src, { alt: get("alt"), cls: get("class"), eager: get("loading") === "eager", sizes });
});
export const shareImage = (u) => { const x = imgUrl(u); return x ? (/res\.cloudinary\.com/.test(x) ? sized(u, 1200).replace("f_auto", "f_jpg") : x) : ""; };
