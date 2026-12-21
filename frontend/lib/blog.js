import { getPage, SITE_URL } from "./content";
import { getPosts, getProduct } from "./cms";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const abs = (u) => (/^https?:/.test(u) ? u : SITE_URL + (u.startsWith("/") ? u : "/" + u));
const imgSrc = (u) => (/^https?:/.test(u) ? u : encodeURI(u.startsWith("/") ? u : "/" + u));
const mins = (html) => Math.max(1, Math.round(String(html).replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length / 200));
const date = (d) => new Date(d).toLocaleDateString("en-GB", { month: "long", year: "numeric", day: "numeric" });

export function postMetadata(p) {
  const s = p.seo || {}, route = "/blog/" + p.slug, image = s.ogImage || p.image;
  return {
    title: s.title || `${p.title} | Oorvani`,
    description: s.description || p.excerpt || undefined,
    robots: s.noindex ? { index: false, follow: false } : undefined,
    alternates: { canonical: s.canonical || route },
    openGraph: { title: s.ogTitle || s.title || p.title, description: s.ogDescription || s.description || p.excerpt || undefined, url: route, siteName: "Oorvani", type: "article", images: image ? [abs(image)] : undefined },
  };
}

/** Builds a blog post page by wrapping the post in the storefront header and footer (taken from a bundled post page). */
const idOf = (t) => t.replace(/<[^>]+>/g, "").toLowerCase().replace(/&[a-z]+;/g, " ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
/** Adds ids to H2 headings and returns the table of contents. */
function withToc(html) {
  const toc = [], used = {};
  const out = String(html).replace(/<h2(\s[^>]*)?>([\s\S]*?)<\/h2>/gi, (_m, _a, inner) => {
    let id = idOf(inner) || "section"; used[id] = (used[id] || 0) + 1; if (used[id] > 1) id += "-" + used[id];
    toc.push({ id, text: inner.replace(/<[^>]+>/g, "") });
    return `<h2 id="${id}">${inner}</h2>`;
  });
  return { html: out, toc };
}

export async function buildPostPage(p) {
  const tpl = getPage("blog__how-to-style-a-kurta");
  const b = tpl.body, a = b.indexOf("<!-- ================= START: Blog post");
  const e0 = b.indexOf("<!-- ================= END: Blog post"), e = b.indexOf("-->", e0) + 3;
  const all = (await getPosts()).filter((x) => x.slug !== p.slug);
  const picked = (p.related || []).map((sl) => all.find((x) => x.slug === sl)).filter(Boolean);
  const more = (picked.length ? picked : all).slice(0, 3);
  const prods = (await Promise.all((p.products || []).map((sl) => getProduct(sl)))).filter((x) => x && x.slug && x.active !== false);
  const inr = (n) => "\u20B9" + Number(n).toLocaleString("en-IN");
  const card = (x) => `<article class="product"><a class="thumb" href="/product/${esc(x.slug)}" aria-label="${esc(x.name)}"><img class="img-main" src="${esc(imgSrc((x.images || [])[0] || ""))}" alt="${esc(x.name)}" loading="lazy" decoding="async">${(x.images || [])[1] ? `<img class="img-alt" src="${esc(imgSrc(x.images[1]))}" alt="" aria-hidden="true" loading="lazy" decoding="async">` : ""}</a><h3 title="${esc(x.name)}"><a href="/product/${esc(x.slug)}">${esc(x.name)}</a></h3><p class="price"><span class="now">${inr(x.price)}</span>${x.mrp > x.price ? ` <s>${inr(x.mrp)}</s> <span class="off">${Math.round((1 - x.price / x.mrp) * 100)}% off</span>` : ""}</p></article>`;
  const { html: body, toc } = withToc(p.content || "");
  const faqs = (p.faqs || []).filter((f) => f.q && f.a);
  const takeaways = (p.takeaways || []).filter(Boolean);
  const article = `<!-- Blog post: ${esc(p.slug)} -->
  <article class="page post" id="blog/${esc(p.slug)}">
    <div class="wrap narrow">
      <a class="back" href="/blog"><svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg> All stories</a>
      <p class="eyebrow">${esc(p.category)}</p>
      <h1>${esc(p.title)}</h1>
      <p class="updated">${esc(date(p.publishedAt || p.createdAt))} · ${mins(p.content)} min read${p.author ? " · " + esc(p.author) : ""}</p>
    </div>
    ${p.image ? `<div class="wrap narrow"><img class="post-cover" src="${esc(imgSrc(p.image))}" alt="${esc(p.imageAlt)}" decoding="async"></div>` : ""}
    ${takeaways.length ? `<div class="wrap narrow"><aside class="post-box"><h2>Key takeaways</h2><ul>${takeaways.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></aside></div>` : ""}
    ${toc.length > 2 ? `<div class="wrap narrow"><nav class="post-toc" aria-label="In this story"><strong>In this story</strong><ol>${toc.map((t) => `<li><a href="#${t.id}">${esc(t.text)}</a></li>`).join("")}</ol></nav></div>` : ""}
    <div class="wrap narrow prose">${body}</div>
    ${prods.length ? `<div class="wrap shop-story"><header class="sec-top"><div><p class="eyebrow">Shop this story</p><h2>Pieces we picked for you</h2></div></header><div class="product-grid">${prods.map(card).join("")}</div></div>` : ""}
    ${faqs.length ? `<div class="wrap narrow"><section class="post-faq"><h2>Frequently asked questions</h2>${faqs.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}</section></div>` : ""}
    ${more.length ? `<div class="wrap narrow more"><h3>${picked.length ? "Keep reading" : "More stories"}</h3><div class="more-grid">${more.map((x) => `<a class="more-link" href="/blog/${esc(x.slug)}"><small>${esc(x.category)}</small><strong>${esc(x.title)}</strong></a>`).join("")}</div></div>` : ""}
  </article>`;
  const ld = { "@context": "https://schema.org", "@type": "Article", headline: p.title, description: p.seo?.description || p.excerpt || undefined, image: p.image ? [abs(p.image)] : undefined, datePublished: p.publishedAt, dateModified: p.updatedAt, author: { "@type": "Person", name: p.author || "Oorvani" }, publisher: { "@type": "Organization", name: "Oorvani" }, mainEntityOfPage: SITE_URL + "/blog/" + p.slug };
  const jsonld = [JSON.stringify(ld)];
  if (faqs.length) jsonld.push(JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }));
  return { route: "/blog/" + p.slug, title: p.title, description: p.excerpt, robots: "", jsonld, body: b.slice(0, a) + article + b.slice(e) };
}

/** Adds published posts (newest first) to the blog index grid. */
export async function fillBlogIndex(body) {
  const posts = await getPosts();
  if (!posts.length) return body;
  const cards = posts.map((p) => `
        <a class="blog-card" href="/blog/${esc(p.slug)}">
          <div class="bi">${p.image ? `<img src="${esc(imgSrc(p.image))}" alt="${esc(p.imageAlt)}" loading="lazy" decoding="async">` : ""}</div>
          <div class="t"><small>${esc(p.category)}</small><h3>${esc(p.title)}</h3><p>${esc(p.excerpt)}</p><span class="read">Read story <svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></div>
        </a>`).join("");
  return body.replace('<div class="blog-grid">', '<div class="blog-grid">' + cards);
}
