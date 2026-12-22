// The header, menus, panels and footer around every storefront page, filled from backend/store.config.js and the live collections.
import { esc } from "./site";
import { shippingText } from "./policies";

const ic = { ig: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".6"/>', fb: '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8Z"/>', yt: '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="m10 9.5 5 2.5-5 2.5Z"/>', pin: '<circle cx="12" cy="12" r="9"/><path d="M11 8c-2 0-3 1.6-3 3 0 1 .6 1.7 1.4 1.7M11 16.5l1.5-6.5c.2-1 1.2-1.5 2-1.2 1.4.5 1.2 2.6.2 3.6-1 1-2.7.8-3.2-.2"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', find: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>' };
const svg = (p) => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
export const ARROW = '<svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

function social(s) {
  const l = [["Instagram", s.instagram, ic.ig], ["Facebook", s.facebook, ic.fb], ["YouTube", s.youtube, ic.yt], ["Pinterest", s.pinterest, ic.pin]].filter((x) => x[1]);
  return l.length ? `<div class="social">${l.map(([n, u, i]) => `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="${n}">${svg(i)}</a>`).join("")}</div>` : "";
}
const lines = (st) => [st.email && `<p>Email: <a href="mailto:${esc(st.email)}">${esc(st.email)}</a></p>`, st.phone && `<p>Phone: <a href="tel:${esc(st.phone.replace(/[^\d+]/g, ""))}">${esc(st.phone)}</a></p>`, st.hours && `<p>Hours: ${esc(st.hours)}</p>`].filter(Boolean).join("");
export const address = (st) => [st.address, [st.city, st.state].filter(Boolean).join(", ")].filter(Boolean).map(esc).join("<br>");

/** The two contact tiles on /contact. A tile without details is left out. */
export const contactTiles = (st) => `${lines(st) ? `<div class="tile"><h3>Customer care</h3>${lines(st)}</div>` : ""}${st.address ? `<div class="tile"><h3>Address</h3><p>${address(st)}</p></div>` : ""}`;

export function header(s, cols) {
  const nav = cols.map((c) => `<a href="/collections/${esc(c.slug)}"${c.slug === "sale" ? ' class="is-sale"' : ""}>${esc(c.name)}</a>`), get = lines({ email: s.store.email, phone: s.store.phone });
  return `<a class="skip" href="#main">Skip to content</a>
<header class="site-header"><div class="wrap nav">
  <a href="/" aria-label="Oorvani home"><img class="logo" src="/assets/logo.webp" width="139" height="34" alt="Oorvani"></a>
  <nav class="nav-links" aria-label="Main"><a href="/shop">Shop All</a>${nav.slice(0, 6).join("")}</nav>
  <div class="icons">
    <button class="icon-btn" id="open-search" type="button" aria-label="Search" aria-controls="search-panel">${svg(ic.find)}</button>
    <a href="/account" aria-label="My account and orders" title="My account">${svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>')}</a>
    <a href="/contact" class="contact-ic" aria-label="Contact us" title="Contact us">${svg('<path d="M4 5h16v11H9l-5 4Z"/><path d="M8 9h8M8 12h5"/>')}</a>
    <button class="icon-btn cart" id="open-wish" type="button" aria-label="Open wishlist" aria-controls="wish-drawer">${svg('<path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11Z"/>')}<span id="wish-count" hidden>0</span></button>
    <button class="icon-btn cart" id="open-cart" type="button" aria-label="Open bag" aria-controls="cart-drawer">${svg('<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/>')}<span id="cart-count" hidden>0</span></button>
    <button class="icon-btn burger" id="burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="drawer"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="ln ln1" d="M4 7h16"/><path class="ln ln2" d="M4 12h16"/><path class="ln ln3" d="M4 17h16"/></svg></button>
  </div>
</div></header>
<div class="overlay" id="overlay"></div>
<aside class="drawer" id="drawer" role="dialog" aria-modal="true" aria-label="Menu" aria-hidden="true" inert><nav aria-label="Menu">
  <div class="drawer-group"><h2>Shop</h2><a href="/shop">Shop All</a>${nav.join("")}</div>
  <div class="drawer-group"><h2>Explore</h2><a href="/blog">Blog</a><a href="/about">About Oorvani</a><a href="/contact">Contact Us</a></div>
  <div class="drawer-group"><h2>Help &amp; Policies</h2><a href="/faq">Help &amp; FAQ</a><a href="/shipping">Shipping Policy</a><a href="/returns">Returns &amp; Exchange</a><a href="/refunds">Refund &amp; Cancellation</a><a href="/privacy">Privacy Policy</a><a href="/terms">Terms &amp; Conditions</a></div>
  ${get ? `<div class="drawer-group"><h2>Get in touch</h2>${get}</div>` : ""}
</nav>${social(s.social) ? `<div class="drawer-social">${social(s.social)}</div>` : ""}</aside>
<section class="search-panel" id="search-panel" role="dialog" aria-modal="true" aria-label="Search" aria-hidden="true" inert><div class="sp-inner">
  <button class="sp-close" id="close-search" type="button" aria-label="Close search">${svg(ic.x)}</button>
  <p class="eyebrow sp-eyebrow">Search Oorvani</p><h2 class="sp-title">What are you looking for?</h2>
  <label class="sp-field"><span class="sr">Search products</span>${svg(ic.find)}<input id="sp-input" type="search" placeholder="Search kurtas, co-ords, sarees..." autocomplete="off"></label>
  <div class="sp-chips"><span>Popular:</span>${cols.map((c) => `<button type="button" data-q="${esc(c.name)}">${esc(c.name)}</button>`).join("")}</div>
  <p class="sp-label" id="sp-label" role="status">Popular right now</p><div class="sp-list" id="sp-list"></div>
</div></section>
<aside class="cart-drawer" id="cart-drawer" role="dialog" aria-modal="true" aria-label="Shopping bag" aria-hidden="true" inert>
  <div class="cd-head"><h2>Shopping bag</h2><p>Thoughtfully made. Lovingly chosen.</p><button class="cd-close" id="close-cart" type="button" aria-label="Close bag">${svg(ic.x)}</button></div>
  <div class="cd-body" id="cd-body"></div>
  <div class="cd-foot" id="cd-foot"><div class="cd-total"><span>Subtotal</span><span id="cd-sub">₹0</span></div>
    <p class="cd-note">${esc(shippingText(s))}. Taxes included.<span id="cd-signin"> You will sign in at checkout.</span></p>
    <a class="btn block" href="/checkout">Checkout ${ARROW}</a><a class="btn btn-ghost block" href="/shop" data-close>Continue shopping</a></div>
</aside>
<aside class="cart-drawer" id="wish-drawer" role="dialog" aria-modal="true" aria-label="Wishlist" aria-hidden="true" inert>
  <div class="cd-head"><h2>Wishlist</h2><p>Pieces you love, saved for later.</p><button class="cd-close" id="close-wish" type="button" aria-label="Close wishlist">${svg(ic.x)}</button></div>
  <div class="cd-body" id="wd-body"></div>
</aside>`;
}

export function footer(s, cols) {
  const li = (a) => a.map(([h, t]) => `<li><a href="${h}">${t}</a></li>`).join(""), st = s.store, touch = lines(st) + (st.address ? `<p>${address(st)}</p>` : "");
  const wa = s.features.whatsapp && st.whatsapp ? `<a class="wa" href="https://wa.me/${esc(st.whatsapp.length === 10 ? "91" + st.whatsapp : st.whatsapp)}" target="_blank" rel="noopener" aria-label="Chat with us on WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.2-4A8 8 0 1 1 8 18.8L4 20Z"/><path d="M9 8.5c0 4 2.5 6.5 6.5 6.5l.8-1.8-2-1-.9.9c-1-.4-1.9-1.3-2.3-2.3l.9-.9-1-2L9 8.5Z"/></svg></a>` : "";
  return `<footer class="site-footer" id="site-footer"><div class="f-main">
  <div class="f-brand"><img src="/assets/logo-light.webp" width="139" height="34" alt="Oorvani" loading="lazy"><em>Wear Your Roots.</em><p>Timeless Indian styles in modern silhouettes, made for everyday wear.</p>${social(s.social)}</div>
  <nav class="f-col" aria-label="Shop"><h2>Shop</h2><ul>${li([["/shop", "Shop All"], ...cols.map((c) => ["/collections/" + esc(c.slug), esc(c.name)])])}</ul></nav>
  <nav class="f-col" aria-label="Customer care"><h2>Customer Care</h2><ul>${li([["/faq", "Help &amp; FAQ"], ["/shipping", "Shipping Policy"], ["/returns", "Returns &amp; Exchange"], ["/refunds", "Refund &amp; Cancellation"], ["/contact", "Contact Us"]])}</ul></nav>
  <nav class="f-col" aria-label="Company"><h2>Company</h2><ul>${li([["/about", "About Oorvani"], ["/blog", "Blog"], ["/privacy", "Privacy Policy"], ["/terms", "Terms &amp; Conditions"]])}</ul></nav>
  <div class="f-col f-contact"><h2>Get in touch</h2>${touch || '<p><a href="/contact">Send us a message</a></p>'}</div>
</div><div class="f-bottom"><span>© ${new Date().getFullYear()} ${esc(st.legalName || "Oorvani")}. All rights reserved.</span><span><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/shipping">Shipping</a> · <a href="/returns">Returns</a></span></div></footer>${wa}`;
}
