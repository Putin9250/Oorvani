import StaticPage from "../lib/StaticPage";
import { getSettings } from "../lib/api";
import { card, getCollections, getProducts, slideRow } from "../lib/shop";

export const metadata = { title: "Page not found | Oorvani", robots: { index: false, follow: true } };

// 404 in running stitch on an embroidery hoop, with the thread still in the needle.
const leaf = (x, y, r, c) => `<path transform="translate(${x} ${y}) rotate(${r})" d="M0 0c10-14 24-16 36-12C30 4 16 10 0 0Z" fill="${c}" opacity=".85"/>`;
const ART = `<svg class="nf-art" viewBox="0 0 440 440" aria-hidden="true">
  <defs><pattern id="nf-w" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M0 4.5h9M4.5 0v9" stroke="#514536" stroke-opacity=".07"/></pattern></defs>
  <rect x="198" y="4" width="44" height="26" rx="6" fill="#8A6A45"/><rect x="210" y="-6" width="20" height="14" rx="4" fill="#C9A36A"/>
  <circle cx="220" cy="220" r="196" fill="#FAF6EE" stroke="#A9825A" stroke-width="16"/><circle cx="220" cy="220" r="180" fill="url(#nf-w)" stroke="#8A6A45" stroke-width="5"/>
  ${leaf(142, 122, -8, "#76763A")}${leaf(188, 104, 14, "#A9360A")}${leaf(238, 106, -20, "#76763A")}${leaf(276, 122, 12, "#D09A1E")}
  <text class="st" x="220" y="274" text-anchor="middle" textLength="300" lengthAdjust="spacingAndGlyphs">404</text>
  <path class="th" d="M352 268c26 30 10 62-30 58s-96-30-128-6-6 62 44 52 96-34 148 4"/>
  <g transform="translate(386 376) rotate(24)"><path d="M-6-3.5h12l58 3.5-58 3.5H-6a3.5 3.5 0 0 1 0-7Z" fill="#8C8FA0"/><ellipse cx="2" cy="0" rx="5" ry="1.5" fill="#F4EFE6"/></g>
</svg>`;

export default async function NotFound() {
  const [cols, products, s] = await Promise.all([getCollections(), getProducts(), getSettings()]);
  return <StaticPage body={`<section class="nf"><div class="wrap">
    <div class="nf-top"><div><p class="eyebrow">Page not found</p><h1>This page slipped a stitch.</h1><p class="lead">We looked, but there is nothing at this address. It may have a typing mistake, or the piece has left the shop.</p>
      <form class="nf-search" action="/shop" role="search"><label class="sr" for="nf-q">Search products</label><input id="nf-q" name="q" type="search" placeholder="Search kurtas, sarees..."><button class="btn btn-ghost" type="submit">Search</button></form>
      <p class="btn-pair"><a class="btn" href="/">Go to home page</a><a class="btn btn-ghost" href="/shop">Shop all</a></p>
      </div>${ART}</div>
    ${slideRow(cols, null)}
    ${products.length ? `<h2>You may like these</h2><div class="product-grid">${products.slice(0, 4).map((p) => card(p, s)).join("")}</div>` : ""}</div></section>`} />;
}
