// Products and collections: read from the backend, and turned into markup on the server.
import { cache } from "react";
import { api, apiRaw, getFields, getReviews, getSettings } from "./api";
import { abs, esc, inr } from "./site";
import { imgTag, imgUrl, imgWorks, shareImage, sized } from "./img";
import { areaName, deliveryText, dispatchText, shippingText } from "./policies";

const NAMES = { "new-arrivals": "New Arrivals", kurtas: "Kurtas", "co-ords": "Co-ords", sarees: "Sarees", sale: "Sale" };
const ORDER = Object.keys(NAMES);
const shows = (p) => p && p.slug && p.active !== false && (p.images || []).some(imgWorks);
const tidy = (p) => ({ ...p, images: p.images.filter(imgWorks), mrp: Math.max(p.mrp || 0, p.price) });

/** Every product customers may see. One without a working photo is left out until its photo is fixed. */
export const getProducts = cache(async () => {
  const first = await api("/api/products?limit=60&page=1"); let items = first?.items || [];
  for (let pg = 2; pg <= (first?.pages || 1) && pg <= 20; pg++) items = items.concat((await api(`/api/products?limit=60&page=${pg}`))?.items || []);
  return items.filter(shows).map(tidy);
});
/** { product } or { moved: "/product/new-address" } or {} */
export const findProduct = cache(async (slug) => { const r = await apiRaw("/api/products/" + encodeURIComponent(slug)); return shows(r.data) ? { product: tidy(r.data) } : { moved: r.body?.moved }; });

/** A product belongs to its main category, to any extra collection ticked in the admin, and to New Arrivals while it is new (if that is switched on). */
export function inCollection(p, slug, s) {
  if (p.category === slug || (p.collections || []).includes(slug)) return true;
  const d = s?.features?.newDays; return slug === "new-arrivals" && d > 0 && Date.now() - new Date(p.createdAt) < d * 86400_000;
}
/** Collections that have something to show, in menu order. */
export const getCollections = cache(async () => {
  const [ps, s, saved] = await Promise.all([getProducts(), getSettings(), api("/api/collections")]), m = new Map();
  for (const slug of ORDER) m.set(slug, { slug, name: NAMES[slug], order: ORDER.indexOf(slug) * 10 });
  for (const p of ps) if (!m.has(p.category)) m.set(p.category, { slug: p.category, name: p.categoryLabel, order: 90 });
  for (const c of saved?.items || []) m.set(c.slug, { ...m.get(c.slug), ...c });
  return [...m.values()].map((c) => ({ ...c, products: ps.filter((p) => inCollection(p, c.slug, s)) })).filter((c) => !c.hidden && c.products.length).sort((a, b) => a.order - b.order);
});

const SZ = ["XS", "S", "M", "L", "XL", "XXL", "3XL"], at = (x) => (SZ.indexOf(x) < 0 ? 99 + (parseFloat(x) || 0) : SZ.indexOf(x));
/** The sizes of a product in the order customers see: the one set by hand in the admin, otherwise XS to 3XL and then numbers. */
export const sizesOf = (p) => (p.ownSizeOrder ? [...(p.sizes || [])] : [...(p.sizes || [])].sort((x, y) => at(x) - at(y)));
const off = (price, mrp) => Math.round((1 - price / mrp) * 100);
export const priceHtml = (price, mrp) => `<span class="now">${inr(price)}</span>${mrp > price ? ` <s><span class="sr">Original price </span>${inr(mrp)}</s> <span class="off">${off(price, mrp)}% off</span>` : ""}`;

/** The everyday colour group of a shade, so that "Ivory Bloom" and "Cream" are found under one filter. */
export function family(hex) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(String(hex || "").replace(/^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i, "#$1$1$2$2$3$3"));
  if (!m) return "";
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const h = !d ? 0 : 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4);
  if (l < 0.13) return "Black"; if (l > 0.95) return "White"; if (s < 0.1) return l > 0.88 ? "White" : "Grey";
  if (h < 12 || h >= 345) return l > 0.7 ? "Pink" : "Red";
  if (h < 40) return l > 0.7 && s < 0.6 ? "Ivory and beige" : l < 0.35 ? "Brown" : s < 0.35 ? "Brown" : "Orange";
  if (h < 68) return l > 0.72 ? "Ivory and beige" : l < 0.38 ? "Green" : "Yellow";
  if (h < 170) return "Green"; if (h < 250) return "Blue"; if (h < 310) return "Purple";
  return l < 0.32 ? "Red" : "Pink";
}

/** Product -> the compact shape public/assets/main.js works with (bag, search, shop filters). */
export function toClient(p, s) {
  const im = p.images, words = [...(p.tags || []), ...(p.colours || []).map((c) => c.name), ...["fabric", "occasion", "fit", "sleeve"].map((k) => p.attrs?.[k])].filter((x) => typeof x === "string" && x);
  return {
    id: p.slug, n: p.name, c: p.categoryLabel, cs: [...ORDER, ...(p.collections || []), p.category].filter((c, i, a) => a.indexOf(c) === i && inCollection(p, c, s)), p: p.price, m: p.mrp,
    t: sized(im[0], 220), i: sized(im[0], 440), i2: im[1] ? sized(im[1], 440) : "", col: (p.colours || []).map((c) => ({ n: c.name, f: family(c.hex) })), fb: String(p.attrs?.fabric || "").trim(), oc: String(p.attrs?.occasion || "").trim(), sz: sizesOf(p),
    sp: (p.sizePrices || []).map((x) => [x.size, x.price, x.mrp || 0]), st: p.stock ?? 0, v: (p.variants || []).map((v) => [v.color || "", v.size || "", v.stock || 0]), k: words.join(" "),
  };
}

const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11Z"/></svg>';
const GRID = "(max-width:900px) 46vw, 270px";
export function card(p, s, { badge = true, eager = false } = {}) {
  const im = p.images, b = !badge ? "" : inCollection(p, "sale", s) ? '<span class="badge b-sale">Sale</span>' : inCollection(p, "new-arrivals", s) ? '<span class="badge b-new">New</span>' : "";
  // The heart sits beside the link, not inside it, so both can be reached with the keyboard. The second photo loads only when someone points at the card.
  return `<article class="product"><div class="thumb-wrap"><a class="thumb" href="/product/${esc(p.slug)}">${b}${imgTag(im[0], { alt: p.name, cls: "img-main", sizes: GRID, eager })}${im[1] ? `<img class="img-alt" data-src="${esc(sized(im[1], 440))}" alt="" aria-hidden="true">` : ""}</a><button class="wish" type="button" data-wish="${esc(p.slug)}" aria-pressed="false" aria-label="Add ${esc(p.name)} to wishlist">${HEART}</button></div><h3 title="${esc(p.name)}"><a href="/product/${esc(p.slug)}">${esc(p.name)}</a></h3><p class="price">${priceHtml(p.price, p.mrp)}</p></article>`;
}

/** Fills the product rows of the home page: the products chosen under Admin > Home page, otherwise the first four of the collection. A row or tile without live products is removed. */
export function fillHome(html, cols, s, products) {
  for (const slug of ORDER) {
    const c = cols.find((x) => x.slug === slug), sec = new RegExp(`<section class="section products[^>]*id="${slug}"[\\s\\S]*?</section>`);
    const own = s.home?.[slug] || {}, chosen = (own.items || []).map((x) => products.find((p) => p.slug === x)).filter(Boolean), row = chosen.length ? chosen : c?.products.slice(0, 4);
    html = html.replace(sec, (m) => (c && own.on !== false ? m.replace('<div class="product-grid"></div>', () => `<div class="product-grid">${row.map((p) => card(p, s)).join("")}</div>`) : ""));
    if (!c) html = html.replace(new RegExp(`<a class="card c\\d" href="/collections/${slug}"[\\s\\S]*?</a>`), "");
    else html = html.replace(new RegExp(`(<a class="card c\\d" href="/collections/${slug}">)(<img[^>]*>)`), (_m, a, img) => {
      const main = c.image && imgWorks(c.image) ? imgTag(c.image, { sizes: "(max-width:900px) 24vw, 220px" }) : img, name = (u) => u.split("/").pop(), used = /src="([^"]+)"/.exec(main)?.[1] || "";
      const other = c.products.flatMap((p) => p.images).find((u) => !name(used).startsWith(name(imgUrl(u)).replace(/\.\w+$/, ""))); // any other photo of this collection
      return a + main + (other ? `<img class="img-alt" data-src="${esc(sized(other, 440))}" alt="" aria-hidden="true">` : "");
    });
  }
  const free = !s.delivery.shippingFee, pay = s.payments.codEnabled;
  return html.replace("{{TRUST_SHIPPING}}", () => (free ? `Free Shipping<br>Across ${areaName(s)}` : s.delivery.freeShippingMin ? `Free Shipping<br>Above ${inr(s.delivery.freeShippingMin)}` : `Shipping<br>Across ${areaName(s)}`))
    .replace("UPI, Cards, COD", pay ? "UPI, Cards, COD" : "UPI, Cards, Netbanking")
    .replaceAll("{{FAQ_PAYMENT}}", `Customers can pay online by UPI, card or netbanking${pay ? ", or choose Cash on Delivery at checkout" : ""}.`)
    .replaceAll("{{FAQ_SHIPPING}}", free ? `Yes. Oorvani offers free shipping across ${areaName(s)}.` : `${esc(shippingText(s))}. The amount is shown before ordering.`);
}

/** Links to every collection in one row that slides sideways on a phone. */
export const slideRow = (cols, on = "") => `<nav class="slide" aria-label="Collections">${[["", "Shop all"], ...cols.map((c) => [c.slug, c.name])].map(([slug, name]) => `<a href="${slug ? "/collections/" + esc(slug) : "/shop"}"${slug === on ? ' class="on" aria-current="page"' : ""}>${esc(name)}</a>`).join("")}</nav>`;

/** The shop page, or one collection. The first products are in the HTML itself, so they show without JavaScript. */
export function fillShop(body, { cols, products, collection, s }) {
  const title = collection ? collection.name : "Shop all";
  const cats = collection ? cols.map((c) => `<a class="chk${c.slug === collection.slug ? " on" : ""}" href="/collections/${esc(c.slug)}"${c.slug === collection.slug ? ' aria-current="page"' : ""}>${esc(c.name)}</a>`).join("") + '<a class="chk" href="/shop">Shop all</a>' : cols.map((c) => `<label class="chk"><input type="checkbox" data-f="cat" value="${esc(c.slug)}"> <span>${esc(c.name)}</span><i data-n="${esc(c.slug)}"></i></label>`).join("");
  return body.replace("{{CAT}}", () => esc(collection?.slug || "")).replace("{{TABS}}", () => slideRow(cols, collection?.slug || "")).replaceAll("{{TITLE}}", () => esc(title)).replace("{{INTRO}}", () => (collection?.intro ? `<p class="shop-intro">${esc(collection.intro)}</p>` : ""))
    .replace("{{COUNT}}", `${products.length} product${products.length === 1 ? "" : "s"}`).replace("{{CATS}}", () => cats).replace("{{GRID}}", () => products.slice(0, 24).map((p, i) => card(p, s, { eager: i < 2 })).join(""))
    .replace("{{PAGES}}", () => { const n = Math.ceil(products.length / 24), base = collection ? "/collections/" + esc(collection.slug) : "/shop"; return n < 2 ? "" : Array.from({ length: n }, (_, i) => `<a href="${base}${i ? "?page=" + (i + 1) : ""}"${i ? "" : ' aria-current="page"'} data-p="${i + 1}">${i + 1}</a>`).join("") + `<a href="${base}?page=2" data-p="2" class="pg-nav" aria-label="Next page">Next &#8250;</a>`; });
}

/* ---------- product page ---------- */
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const stars = (n) => `<span class="stars" role="img" aria-label="${n} out of 5 stars">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= Math.round(n) ? "on" : ""}">★</i>`).join("")}</span>`;
const stockOf = (p, size) => (p.variants?.length ? p.variants.filter((v) => !size || v.size === size).reduce((t, v) => t + v.stock, 0) : p.stock || 0);

function sizeGuide(p, s) {
  const g = (s.sizeGuides || []).find((x) => x.category === p.category) || (s.sizeGuides || []).find((x) => x.category === "all");
  if (!g || !p.sizes?.length) return ["", ""];
  const cm = (v) => String(v).replace(/\d+(\.\d+)?/g, (n) => String(Math.round(n * 2.54 * 2) / 2));
  const table = (f, unit, hide) => `<table data-unit="${unit}"${hide ? " hidden" : ""}><thead><tr>${g.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead><tbody>${g.rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${esc(f(c))}</td>` : `<th scope="row">${esc(c)}</th>`)).join("")}</tr>`).join("")}</tbody></table>`;
  return ['<button class="link-s" type="button" id="open-sizes">Size guide</button>', `<dialog class="dlg" id="size-dlg" aria-labelledby="size-h"><div class="dlg-top"><h2 id="size-h">Size guide</h2><button class="cd-close" type="button" data-dlg-close aria-label="Close">&times;</button></div><div class="seg2"><button type="button" data-u="in" class="on" aria-pressed="true">Inches</button><button type="button" data-u="cm" aria-pressed="false">Centimetres</button></div><div class="dlg-scroll">${table((x) => x, "in")}${table(cm, "cm", true)}</div>${g.note ? `<p>${esc(g.note)}</p>` : ""}</dialog>`];
}

function pdpMain(p, related, fields, s, rv) {
  const im = p.images, meta = (u) => (p.imageMeta || []).find((m) => m.url === u) || {}, alt = (u, k) => meta(u).alt || `${p.name}${meta(u).colour ? " in " + meta(u).colour : ""}, photo ${k + 1}`;
  /* before a colour is picked only the general photos show (all of them when there are none) */
  const general = im.some((u) => !meta(u).colour), off = (u) => (general && meta(u).colour && (p.colours || []).length > 1 ? " hidden" : ""), first = Math.max(0, im.findIndex((u) => !off(u)));
  const thumbs = im.map((u, k) => `<button type="button" class="${k === first ? "on" : ""}" data-thumb="${k}"${off(u)} aria-label="View photo ${k + 1}">${imgTag(u, { sizes: "84px", max: 220 })}</button>`).join("");
  const slides = im.map((u, k) => `<div class="g-slide" data-colour="${esc(meta(u).colour || "")}"${off(u)}>${imgTag(u, { alt: alt(u, k), sizes: "(max-width:900px) 100vw, 520px", eager: k === first, attrs: `data-full="${esc(sized(u, 1600))}"`, max: 1200 })}</div>`).join("");
  const dots = im.length > 1 ? im.map((u, k) => `<button type="button" class="${k === first ? "on" : ""}" data-dot="${k}"${off(u)} aria-label="Go to photo ${k + 1}"></button>`).join("") : "";
  const sizeList = sizesOf(p), [guideBtn, guide] = sizeGuide(p, s);
  const colours = (p.colours || []).length ? `<div class="opt"><div class="opt-label">Colour: <b id="sel-color">Select</b></div><div class="swatches" role="radiogroup" aria-label="Colour">${p.colours.map((c) => `<button type="button" class="swatch" role="radio" aria-checked="false" data-color="${esc(c.name)}" style="--c:${esc(c.hex)}" aria-label="${esc(c.name)}" title="${esc(c.name)}"></button>`).join("")}</div></div>` : "";
  const sizes = sizeList.length ? `<div class="opt"><div class="opt-label">Size: <b id="sel-size">Select</b>${guideBtn}</div><div class="sizes" role="radiogroup" aria-label="Size">${sizeList.map((x) => `<button type="button" class="size" role="radio" aria-checked="false" data-size="${esc(x)}">${esc(x)}</button>`).join("")}</div></div>` : "";
  const rows = (fields || []).filter((f) => f.showOnPdp).map((f) => { let v = p.attrs?.[f.key]; if (f.type === "boolean") v = v ? "Yes" : ""; return v === undefined || v === null || v === "" ? "" : `<div><dt>${esc(f.label)}</dt><dd>${esc(v)}</dd></div>`; }).join("");
  const cod = s.payments.codEnabled, ship = [dispatchText(s), deliveryText(s)].filter(Boolean).join(" ");
  const reviews = s.features.reviews ? `<section class="reviews" id="reviews" aria-labelledby="rv-h"><h2 id="rv-h">Customer reviews</h2>${rv.count ? `<p class="rv-avg">${stars(rv.average)} <b>${rv.average}</b> from ${rv.count} verified ${rv.count === 1 ? "buyer" : "buyers"}</p>` : '<p class="rv-none">No reviews yet. Customers who received this piece can write the first one from their account.</p>'}${rv.items.map((r) => `<article>${stars(r.rating)}${r.title ? `<h3>${esc(r.title)}</h3>` : ""}<p>${esc(r.text)}</p><small>${esc(r.name)}, verified buyer</small></article>`).join("")}</section>` : "";
  return `<div class="wrap section pdp-page">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/collections/${esc(p.category)}">${esc(p.categoryLabel)}</a><span>/</span><span class="cur" aria-current="page">${esc(p.name)}</span></nav>
  <div class="pdp-grid" id="pdp" data-id="${esc(p.slug)}">
    <div class="gallery${im.length > 1 ? "" : " single"}">${im.length > 1 ? `<div class="g-thumbs">${thumbs}</div>` : ""}
      <div class="g-main" id="g-main"><div class="g-track" id="g-track" tabindex="0" role="group" aria-label="Product photos">${slides}</div><button class="g-arrow prev" type="button" aria-label="Previous photo">&#8249;</button><button class="g-arrow next" type="button" aria-label="Next photo">&#8250;</button><div class="g-dots">${dots}</div><button class="g-zoom" id="g-zoom" type="button"><span class="m">Click to zoom</span><span class="t">Tap to zoom</span></button></div>
    </div>
    <div class="pdp-info">
      <span class="eyebrow">${esc(p.categoryLabel)}</span><h1>${esc(p.name)}</h1>
      ${rv.count ? `<a class="rv-link" href="#reviews">${stars(rv.average)} ${rv.count} review${rv.count === 1 ? "" : "s"}</a>` : ""}
      <div class="pdp-price" id="pdp-price" aria-live="polite">${priceHtml(p.price, p.mrp)}</div>
      <p class="tax">Inclusive of all taxes. ${esc(shippingText(s))}.</p>
      ${colours}${sizes}
      <div class="buy-row" id="buy-row"><div class="qty"><button type="button" data-q="-1" aria-label="Decrease quantity">&minus;</button><span id="pdp-qty" aria-live="polite">1</span><button type="button" data-q="1" aria-label="Increase quantity">+</button></div><button class="btn" id="add-bag" type="button">Add to bag</button><button class="btn btn-dark" id="buy-now" type="button">Buy now</button></div>
      <p class="pdp-stock" id="pdp-stock"></p><p class="pdp-msg" id="pdp-msg" role="status" aria-live="polite"></p>
      ${s.features.stockAlerts && s.emailEnabled ? '<form class="alert-form" id="alert-form" hidden novalidate><label for="alert-email">Email me when it is back</label><div><input id="alert-email" type="email" autocomplete="email" placeholder="Your email address"><button class="btn sm" type="submit">Tell me</button></div><p id="alert-msg" role="status"></p></form>' : ""}
      <button class="pdp-wish" type="button" data-wish="${esc(p.slug)}" aria-pressed="false">${HEART}<span class="wl-text">Add to wishlist</span></button>
      <ul class="perks"><li>${CHECK}${esc(shippingText(s))}</li><li>${CHECK}Easy returns within 7 days</li><li>${CHECK}Secure payment: UPI, cards${cod ? " and Cash on Delivery" : " and netbanking"}</li></ul>
      <div class="acc">
        ${p.description ? `<details open><summary>Description</summary>${p.description.split(/\n{2,}/).map((x) => `<p>${esc(x).replace(/\n/g, "<br>")}</p>`).join("")}</details>` : ""}
        ${rows ? `<details open><summary>Product details</summary><dl class="specs">${rows}</dl></details>` : ""}
        <details><summary>Shipping &amp; returns</summary><p>${ship ? esc(ship) + " " : ""}Returns and exchanges are accepted within 7 days of delivery on unused items with tags. See our <a class="link-s" href="/returns">returns policy</a>.</p></details>
      </div>
    </div>
  </div>
  ${reviews}
  ${related.length ? `<section class="pdp-related" aria-labelledby="rel-h"><span class="eyebrow">You may also like</span><h2 id="rel-h">Pairs well with</h2><div class="product-grid">${related.map((r) => card(r, s, { badge: false })).join("")}</div></section>` : ""}
  ${s.features.recentlyViewed ? '<section class="pdp-related" id="recent" hidden aria-labelledby="rec-h"><h2 id="rec-h">Recently viewed</h2><div class="product-grid" id="recent-list"></div></section>' : ""}
</div>${guide}`;
}

/** Without a written description, the search text is built from what is really known about this product. */
export function productDescription(p, s) {
  if (p.description) { const t = p.description.replace(/\s+/g, " ").trim(); return t.length <= 160 ? t : t.slice(0, 157).replace(/\s+\S*$/, "") + "..."; }
  const cols = (p.colours || []).map((c) => c.name.toLowerCase()), sz = sizesOf(p), a = p.attrs || {};
  return [`${p.name} at ${inr(p.price)}${p.mrp > p.price ? ` (${off(p.price, p.mrp)}% off)` : ""}.`, a.fabric && `Fabric: ${a.fabric}.`, cols.length && `In ${cols.length > 1 ? cols.slice(0, -1).join(", ") + " and " + cols.at(-1) : cols[0]}.`, sz.length ? `Size${sz.length > 1 ? "s" : ""} ${sz.length > 3 && sz.every((x) => SZ.includes(x)) && !p.ownSizeOrder ? `${sz[0]} to ${sz.at(-1)}` : sz.join(", ")}.` : "Free size.", `${s ? shippingText(s) + " and easy" : "Easy"} returns within 7 days.`].filter(Boolean).join(" ").slice(0, 165);
}

export async function buildProductPage(p) {
  const [all, fields, s, rv] = await Promise.all([getProducts(), getFields(), getSettings(), getReviews(p.slug)]);
  const related = all.filter((x) => x.slug !== p.slug && (x.category === p.category || (x.collections || []).some((c) => (p.collections || []).includes(c)))).slice(0, 4);
  const url = abs("/product/" + p.slug), d = s.delivery;
  const offer = (size) => {
    const x = size && (p.sizePrices || []).find((k) => k.size === size);
    return { "@type": "Offer", url, priceCurrency: "INR", price: x ? x.price : p.price, availability: `https://schema.org/${stockOf(p, size) > 0 ? "InStock" : "OutOfStock"}`, itemCondition: "https://schema.org/NewCondition", ...(size ? { name: `Size ${size}`, sku: `${p.slug}-${size}`.toLowerCase() } : {}),
      shippingDetails: { "@type": "OfferShippingDetails", shippingRate: { "@type": "MonetaryAmount", value: d.shippingFee && !(d.freeShippingMin && p.price >= d.freeShippingMin) ? d.shippingFee : 0, currency: "INR" }, shippingDestination: { "@type": "DefinedRegion", addressCountry: "IN" } },
      hasMerchantReturnPolicy: { "@type": "MerchantReturnPolicy", applicableCountry: "IN", returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow", merchantReturnDays: 7, returnMethod: "https://schema.org/ReturnByMail", merchantReturnLink: abs("/returns") } };
  };
  const ld = { "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.description || productDescription(p, s), sku: p.slug, url, image: p.images.map((u) => abs(shareImage(u))), brand: { "@type": "Brand", name: "Oorvani" }, category: p.categoryLabel, offers: p.sizes?.length ? sizesOf(p).map(offer) : offer("") };
  if (rv.count) ld.aggregateRating = { "@type": "AggregateRating", ratingValue: rv.average, reviewCount: rv.count };
  return { body: pdpMain(p, related, fields, s, rv), jsonld: [ld, crumbs([["Home", "/"], [p.categoryLabel, "/collections/" + p.category], [p.name, "/product/" + p.slug]])] };
}
export const crumbs = (list) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: list.map(([name, u], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(u) })) });
