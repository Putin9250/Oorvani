import { getPage, SITE_URL } from "./content";
import { getPosts } from "./cms";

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
export async function buildPostPage(p) {
  const tpl = getPage("blog__how-to-style-a-kurta");
  const b = tpl.body, a = b.indexOf("<!-- ================= START: Blog post");
  const e0 = b.indexOf("<!-- ================= END: Blog post"), e = b.indexOf("-->", e0) + 3;
  const more = (await getPosts()).filter((x) => x.slug !== p.slug).slice(0, 3);
  const article = `<!-- Blog post: ${esc(p.slug)} -->
  <article class="page post" id="blog/${esc(p.slug)}">
    <div class="wrap narrow">
      <a class="back" href="/blog"><svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg> All stories</a>
      <p class="eyebrow">${esc(p.category)}</p>
      <h1>${esc(p.title)}</h1>
      <p class="updated">${esc(date(p.publishedAt || p.createdAt))} · ${mins(p.content)} min read${p.author ? " · " + esc(p.author) : ""}</p>
    </div>
    ${p.image ? `<div class="wrap narrow"><img class="post-cover" src="${esc(imgSrc(p.image))}" alt="${esc(p.imageAlt)}" decoding="async"></div>` : ""}
    <div class="wrap narrow prose">${p.content}</div>
    ${more.length ? `<div class="wrap narrow more"><h3>More stories</h3><div class="more-grid">${more.map((x) => `<a class="more-link" href="/blog/${esc(x.slug)}"><small>${esc(x.category)}</small><strong>${esc(x.title)}</strong></a>`).join("")}</div></div>` : ""}
  </article>`;
  const ld = { "@context": "https://schema.org", "@type": "Article", headline: p.title, description: p.seo?.description || p.excerpt || undefined, image: p.image ? [abs(p.image)] : undefined, datePublished: p.publishedAt, dateModified: p.updatedAt, author: { "@type": "Person", name: p.author || "Oorvani" }, publisher: { "@type": "Organization", name: "Oorvani" }, mainEntityOfPage: SITE_URL + "/blog/" + p.slug };
  return { route: "/blog/" + p.slug, title: p.title, description: p.excerpt, robots: "", jsonld: [JSON.stringify(ld)], body: b.slice(0, a) + article + b.slice(e) };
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
