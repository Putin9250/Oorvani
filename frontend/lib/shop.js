// Server-side helpers: load products from the API (falls back to the bundled starter catalogue) and render product markup.
import fs from "node:fs";
import path from "node:path";
import { getPage } from "./content";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/$/, "");
const REVALIDATE = 30; // seconds: admin changes show on the site within this time

/** Returns { status, data }. status 0 means the API could not be reached at all. */
async function apiRaw(p) {
  try {
    const r = await fetch(API + p, { next: { revalidate: REVALIDATE } });
    return { status: r.status, data: r.ok ? await r.json() : null };
  } catch {
    return { status: 0, data: null };
  }
}
const api = async (p) => (await apiRaw(p)).data;

let seedCache;
function seed() {
  if (!seedCache) seedCache = JSON.parse(fs.readFileSync(path.join(process.cwd(), "content", "_products.json"), "utf8"));
  return seedCache;
}

export async function getProducts() {
  const r = await api("/api/products?limit=60&page=1");
  if (!r || !Array.isArray(r.items)) return seed();
  let items = r.items;
  for (let pg = 2; pg <= (r.pages || 1) && pg <= 10; pg++) {
    const more = await api(`/api/products?limit=60&page=${pg}`);
    if (more?.items) items = items.concat(more.items);
  }
  return items;
}
export async function getProduct(slug) {
  const r = await apiRaw("/api/products/" + encodeURIComponent(slug));
  if (r.data && r.data.slug) return r.data;
  // A hidden or deleted product answers 404 and must stay gone. The bundled starter catalogue is only for when the API is down.
  return r.status === 0 ? seed().find((p) => p.slug === slug) || null : null;
}
export async function getFields() {
  const r = await api("/api/fields");
  return r?.items || [];
}

const SZ = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
/** Sizes in the usual order (XS ... 3XL); unknown sizes go last. */
export const sortSizes = (a) => [...(a || [])].sort((x, y) => (SZ.indexOf(x) < 0 ? 99 : SZ.indexOf(x)) - (SZ.indexOf(y) < 0 ? 99 : SZ.indexOf(y)));
export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const inr = (n) => "₹" + Number(n).toLocaleString("en-IN");
const off = (p) => Math.round(((p.mrp - p.price) / p.mrp) * 100);

/** Stored image value -> URL for the browser. Cloudinary URLs pass through; local files live under /public. */
export function imgUrl(u) {
  if (!u) return "";
  if (/^https?:/i.test(u)) return u;
  return encodeURI("/" + String(u).replace(/^\//, "")).replace(/%25/g, "%");
}
/** Same, but relative (no leading slash) because assets/main.js prefixes the site root itself. */
const rel = (u) => (/^https?:/i.test(u || "") ? u : imgUrl(u).replace(/^\//, ""));

/** API product -> compact shape used by assets/main.js (cart, search, shop filters). */
export function toClient(p) {
  const imgs = p.images || [];
  return {
    id: p.slug, n: p.name, c: p.categoryLabel, cs: p.category, p: p.price, m: p.mrp,
    i: rel(imgs[0]), i2: rel(imgs[1] || imgs[0]), h: "product/" + p.slug,
    col: (p.colours || []).map((c) => ({ n: c.name, hex: c.hex })), sz: sortSizes(p.sizes), sp: (p.sizePrices || []).map((x) => [x.size, x.price, x.mrp || 0]), st: p.stock ?? null, v: (p.variants || []).map((v) => [v.color || "", v.size || "", v.stock || 0]), a: "", b: "",
  };
}

const GRAD = { "new-arrivals": "g-new", kurtas: "g-kurta", "co-ords": "g-coord", sarees: "g-saree", sale: "g-sale" };
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11Z"/></svg>';

export function card(p, withBadge = true) {
  const im = p.images || [];
  const badge = !withBadge ? "" : p.category === "new-arrivals" ? '<span class="badge b-new">New</span>' : p.category === "sale" ? '<span class="badge b-sale">Sale</span>' : "";
  return `<article class="product"><a class="thumb ${GRAD[p.category] || ""}" href="/product/${esc(p.slug)}" aria-label="${esc(p.name)}">${badge}<button class="wish" type="button" data-wish="${esc(p.slug)}" aria-pressed="false" aria-label="Add to wishlist">${HEART}</button><img class="img-main" src="${esc(imgUrl(im[0]))}" alt="${esc(p.name)}" loading="lazy" decoding="async"><img class="img-alt" src="${esc(imgUrl(im[1] || im[0]))}" alt="" aria-hidden="true" loading="lazy" decoding="async"></a><h3 title="${esc(p.name)}"><a href="/product/${esc(p.slug)}">${esc(p.name)}</a></h3><p class="price"><span class="now">${inr(p.price)}</span> <s>${inr(p.mrp)}</s> <span class="off">${off(p)}% off</span></p></article>`;
}

/** Rebuilds the four-product grids of the home page sections from live products. */
export function fillHome(html, products) {
  for (const sid of Object.keys(GRAD)) {
    const at = html.indexOf(`id="${sid}"`);
    if (at < 0) continue;
    const gs = html.indexOf('<div class="product-grid">', at);
    const end = html.indexOf("</section>", gs);
    const lastArticle = html.lastIndexOf("</article>", end);
    if (gs < 0 || lastArticle < 0) continue;
    const cards = products.filter((p) => p.category === sid).slice(0, 4).map((p) => card(p)).join("\n");
    html = html.slice(0, gs + 26) + "\n" + cards + html.slice(lastArticle + 10);
  }
  return html;
}

const CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

function pdpMain(p, related, fields) {
  const im = (p.images || []).map(imgUrl);
  const thumbs = im.map((u, k) => `<button type="button" class="${k ? "" : "on"}" data-thumb="${esc(u)}" aria-label="View image ${k + 1}"><img src="${esc(u)}" alt=""></button>`).join("");
  const slides = im.map((u, k) => `<div class="g-slide"><img src="${esc(u)}" alt="${esc(p.name)} view ${k + 1}"${k ? " loading=lazy" : ""}></div>`).join("");
  const dots = im.map((_, k) => `<button type="button" class="${k ? "" : "on"}" data-dot="${k}" aria-label="Go to image ${k + 1}"></button>`).join("");
  const colours = (p.colours || []).length ? `<div class="opt"><div class="opt-label">Colour: <b id="sel-color">Select</b></div><div class="swatches" role="radiogroup" aria-label="Colour">${p.colours.map((c) => `<button type="button" class="swatch" role="radio" aria-checked="false" data-color="${esc(c.name)}" style="--c:${esc(c.hex)}" aria-label="${esc(c.name)}" title="${esc(c.name)}"></button>`).join("")}</div></div>` : "";
  const sizeList = sortSizes(p.sizes);
  const sizes = sizeList.length ? `<div class="opt"><div class="opt-label">Size: <b id="sel-size">Select</b></div><div class="sizes" role="radiogroup" aria-label="Size">${sizeList.map((s) => `<button type="button" class="size" role="radio" aria-checked="false" data-size="${esc(s)}">${esc(s)}</button>`).join("")}</div></div>` : "";
  const desc = p.description || `${p.name} is part of Oorvani's ${String(p.categoryLabel).toLowerCase()} edit: an easy silhouette made for everyday wear and festive evenings alike.`;
  const extra = (fields || []).filter((f) => f.showOnPdp).map((f) => {
    let v = p.attrs?.[f.key];
    if (f.type === "boolean") v = v ? "Yes" : "";
    return v === undefined || v === null || v === "" ? "" : `<details><summary>${esc(f.label)}</summary><p>${esc(v)}</p></details>`;
  }).join("");
  return `<main>
<div class="wrap section pdp-page" style="padding-top:28px">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/shop?cat=${esc(p.category)}">${esc(p.categoryLabel)}</a><span>/</span>${esc(p.name)}</nav>
  <div class="pdp-grid" id="pdp" data-id="${esc(p.slug)}">
    <div class="gallery">
      <div class="g-thumbs">${thumbs}</div>
      <div class="g-main" id="g-main"><div class="g-track" id="g-track">${slides}</div><button class="g-arrow prev" type="button" aria-label="Previous image">&#8249;</button><button class="g-arrow next" type="button" aria-label="Next image">&#8250;</button><div class="g-dots">${dots}</div></div>
    </div>
    <div class="pdp-info">
      <span class="eyebrow">${esc(p.categoryLabel)}</span>
      <h1>${esc(p.name)}</h1>
      <div class="pdp-price"><span>${inr(p.price)}</span><s>${inr(p.mrp)}</s><span class="off">${off(p)}% off</span></div>
      <p class="tax">Inclusive of all taxes. Free shipping across India.</p>
      ${colours}${sizes}
      <div class="buy-row">
        <div class="qty"><button type="button" data-q="-1" aria-label="Decrease quantity">&minus;</button><span id="pdp-qty">1</span><button type="button" data-q="1" aria-label="Increase quantity">+</button></div>
        <button class="btn" id="add-bag" type="button">Add to bag</button>
        <button class="btn btn-dark" id="buy-now" type="button">Buy now</button>
      </div>
      <p class="pdp-msg" id="pdp-msg" role="status" aria-live="polite"></p>
      <button class="pdp-wish" type="button" data-wish="${esc(p.slug)}" aria-pressed="false">${HEART}<span class="wl-text">Add to wishlist</span></button>
      <ul class="perks">
        <li>${CHECK}Free shipping across India</li>
        <li>${CHECK}Easy returns within 7 days</li>
        <li>${CHECK}Secure payment: UPI, cards and Cash on Delivery</li>
      </ul>
      <div class="acc">
        <details open><summary>Description</summary><p>${esc(desc)}</p></details>
        ${extra}
        <details><summary>Shipping &amp; returns</summary><p>Orders ship within 2 to 4 working days. Returns and exchanges are accepted within 7 days of delivery on unused items with tags. See our <a class="link-s" href="/returns">returns policy</a>.</p></details>
      </div>
    </div>
  </div>
  ${related.length ? `<section class="pdp-related" aria-labelledby="rel-h"><span class="eyebrow">You may also like</span><h2 id="rel-h">Pairs well with</h2><div class="product-grid">${related.map((r) => card(r, false)).join("")}</div></section>` : ""}
</div>
</main>`;
}

/** Full product page (header/footer shell from an existing page + generated main content), plus its SEO data. */
export async function buildProductPage(slug) {
  const p = await getProduct(slug);
  if (!p || p.active === false) return null;
  const [all, fields] = await Promise.all([getProducts(), getFields()]);
  const related = all.filter((x) => x.category === p.category && x.slug !== p.slug).slice(0, 4);
  const shell = getPage("product__noor-ivory-bloom-kurta").body;
  const body = shell.slice(0, shell.indexOf("<main>")) + pdpMain(p, related, fields) + shell.slice(shell.indexOf("</main>") + 7);
  const desc = (p.description || `Buy ${p.name} at Oorvani. ${p.categoryLabel} with free shipping across India.`).slice(0, 160);
  const ld = JSON.stringify({
    "@context": "https://schema.org", "@type": "Product", name: p.name, description: desc, sku: p.slug,
    image: (p.images || []).map((u) => (/^https?:/.test(u) ? u : (process.env.NEXT_PUBLIC_SITE_URL || "") + imgUrl(u))),
    brand: { "@type": "Brand", name: "Oorvani" },
    offers: { "@type": "Offer", priceCurrency: "INR", price: p.price, availability: p.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" },
  }).replace(/</g, "\\u003c");
  return { route: "/product/" + p.slug, title: `${p.name} | Oorvani`, description: desc, robots: "", jsonld: [ld], body };
}
