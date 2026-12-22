import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Script from "next/script";
import { API, getSettings } from "./api";
import { safeJson } from "./site";
import { getCollections, getProducts, toClient } from "./shop";
import { footer, header } from "./shell";

/** Short fingerprint of a public file, so browsers may keep it for a year and still get every new version at once. */
const seen = {};
export function versioned(file) {
  if (process.env.NODE_ENV !== "production" || !seen[file]) seen[file] = `${file}?v=${crypto.createHash("sha1").update(fs.readFileSync(path.join(process.cwd(), "public", file))).digest("hex").slice(0, 10)}`;
  return seen[file];
}

// A returning customer sees their own picture at once, instead of the empty icon while the sign-in service is still loading.
const FACE = `try{var m=JSON.parse(localStorage.getItem("oorvani_me")),a=document.querySelector('.icons a[href="/account"]');if(m&&a&&/^https:\\/\\//.test(m.i)){var g=new Image();g.className="avatar";g.alt="";g.src=m.i;a.prepend(g)}}catch(e){}`;

/** A storefront page: the shared header and footer around the page's own content, plus the live data main.js needs. */
export default async function StaticPage({ body, jsonld = [] }) {
  const [s, cols, products] = await Promise.all([getSettings(), getCollections(), getProducts()]);
  // Public values only. Never put a secret here.
  // On your own computer the browser reaches the backend through this site (/api), because some browsers and blockers stop a page from calling a second localhost address.
  const list = JSON.stringify(products.map((p) => toClient(p, s))), catalog = "/catalog.json?v=" + crypto.createHash("sha1").update(list).digest("hex").slice(0, 12);
  const cfg = { catalog, api: /\/\/(localhost|127\.0\.0\.1)/.test(API) ? "" : API, clerkKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || "", delivery: s.delivery, pay: s.payments, f: s.features, mail: s.emailEnabled, t: Date.now() };
  return (
    <>
      {jsonld.filter(Boolean).map((j, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJson(j) }} />)}
      {/* The shop script fills in the signed-in face, bag count and hearts before React looks at this block, on purpose, so React is told not to expect the server copy. */}
      <div style={{ display: "contents" }} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: header(s, cols) + `<main id="main" tabindex="-1">${body}</main>` + footer(s, cols) }} />
      <script dangerouslySetInnerHTML={{ __html: `window.OORVANI=${safeJson(cfg)};${FACE}` }} />
      <Script src={versioned("/assets/main.js")} strategy="afterInteractive" />
    </>
  );
}
