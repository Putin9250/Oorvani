import { samplePosts } from "./content";
import { getPosts, getPost, getSettings } from "./api";
import { abs, esc, SITE_URL } from "./site";
import { imgTag, imgUrl, shareImage } from "./img";
import { card, getProducts } from "./shop";
import { ARROW } from "./shell";

const mins = (html) => Math.max(1, Math.round(String(html || "").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length / 200));
const date = (d) => new Date(d).toLocaleDateString("en-GB", { month: "long", year: "numeric", day: "numeric", timeZone: "Asia/Kolkata" });

/** A post saved in the admin, or the story that came with the site. */
export const findPost = async (slug) => (await getPost(slug)) || samplePosts().find((p) => p.slug === slug) || null;
/** Posts from the admin first, then the bundled stories that have not been copied there. */
export async function allPosts() { const own = await getPosts(), have = new Set(own.map((p) => p.slug)); return [...own, ...samplePosts().filter((p) => !have.has(p.slug))]; }

export function postMetadata(p) {
  const s = p.seo || {}, route = "/blog/" + p.slug, image = s.ogImage || p.image;
  return {
    title: s.title || `${p.title} | Oorvani`, description: s.description || p.excerpt || undefined, robots: s.noindex ? { index: false, follow: false } : undefined, alternates: { canonical: s.canonical || route },
    openGraph: { title: s.ogTitle || s.title || p.title, description: s.ogDescription || s.description || p.excerpt || undefined, type: "article", images: image ? [abs(shareImage(image))] : undefined },
  };
}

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
  const [posts, products, s] = await Promise.all([allPosts(), getProducts(), getSettings()]), all = posts.filter((x) => x.slug !== p.slug);
  const picked = (p.related || []).map((sl) => all.find((x) => x.slug === sl)).filter(Boolean), more = (picked.length ? picked : all).slice(0, 3);
  const prods = (p.products || []).map((sl) => products.find((x) => x.slug === sl)).filter(Boolean);
  const { html: body, toc } = withToc(p.content || ""), faqs = (p.faqs || []).filter((f) => f.q && f.a), takeaways = (p.takeaways || []).filter(Boolean);
  const article = `<article class="page post">
    <div class="wrap narrow"><a class="back" href="/blog"><svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg> All stories</a>
      <p class="eyebrow">${esc(p.category)}</p><h1>${esc(p.title)}</h1><p class="updated">${esc(date(p.publishedAt || p.createdAt))} · ${mins(p.content)} min read${p.author ? " · " + esc(p.author) : ""}</p></div>
    ${p.image ? `<div class="wrap narrow">${imgTag(p.image, { alt: p.imageAlt || "", cls: "post-cover", eager: true, sizes: "(max-width:820px) 100vw, 772px" })}</div>` : ""}
    ${takeaways.length ? `<div class="wrap narrow"><aside class="post-box"><h2>Key takeaways</h2><ul>${takeaways.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></aside></div>` : ""}
    ${toc.length > 3 ? `<div class="wrap narrow"><nav class="post-toc" aria-label="In this story"><strong>In this story</strong><ol>${toc.map((t) => `<li><a href="#${t.id}">${t.text}</a></li>`).join("")}</ol></nav></div>` : ""}
    <div class="wrap narrow prose">${body}</div>
    ${prods.length ? `<div class="wrap shop-story"><header class="sec-top"><div><p class="eyebrow">Shop this story</p><h2>Pieces we picked for you</h2></div></header><div class="product-grid">${prods.map((x) => card(x, s, { badge: false })).join("")}</div></div>` : ""}
    ${faqs.length ? `<div class="wrap narrow"><section class="post-faq"><h2>Frequently asked questions</h2>${faqs.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}</section></div>` : ""}
    ${more.length ? `<div class="wrap narrow more"><h2>${picked.length ? "Keep reading" : "More stories"}</h2><div class="more-grid">${more.map((x) => `<a class="more-link" href="/blog/${esc(x.slug)}"><small>${esc(x.category)}</small><strong>${esc(x.title)}</strong></a>`).join("")}</div></div>` : ""}
  </article>`;
  const jsonld = [{ "@context": "https://schema.org", "@type": "Article", headline: p.title, description: p.seo?.description || p.excerpt || undefined, image: p.image ? [abs(shareImage(p.image))] : undefined, datePublished: p.publishedAt, dateModified: p.updatedAt || p.publishedAt, author: { "@type": p.author && p.author !== "Oorvani" ? "Person" : "Organization", name: p.author || "Oorvani" }, publisher: { "@type": "Organization", name: "Oorvani", logo: abs("/assets/favicon-512.png") }, mainEntityOfPage: SITE_URL + "/blog/" + p.slug }];
  if (faqs.length) jsonld.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) });
  return { body: article, jsonld };
}

export async function fillBlogIndex(body) {
  const cards = (await allPosts()).map((p, i) => `<a class="blog-card" href="/blog/${esc(p.slug)}"><div class="bi">${p.image ? imgTag(p.image, { alt: p.imageAlt || "", sizes: "(max-width:900px) 100vw, 580px", eager: !i }) : ""}</div><div class="t"><small>${esc(p.category)}${p.content ? ` · ${mins(p.content)} min read` : p.minutes ? ` · ${p.minutes} min read` : ""}</small><h2>${esc(p.title)}</h2><p>${esc(p.excerpt)}</p><span class="read">Read story ${ARROW}</span></div></a>`).join("");
  return body.replace(/<div class="blog-grid">[\s\S]*?<\/div>\s*<\/div>\s*<\/section>/, () => `<div class="blog-grid">${cards}</div></div></section>`);
}
export { imgUrl };
