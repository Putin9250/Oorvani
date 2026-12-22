import fs from "node:fs";
import path from "node:path";

const dir = path.join(process.cwd(), "content"), cache = new Map();
const read = (f) => { if (!cache.has(f)) cache.set(f, fs.existsSync(path.join(dir, f)) ? JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) : null); return cache.get(f); };

/** The fixed pages. Their files hold the main part only; the header and footer come from lib/shell.js. */
export const PAGES = ["home", "shop", "about", "contact", "faq", "blog", "privacy", "terms", "shipping", "returns", "refunds", "checkout", "account", "order-confirmation", "invoice"];
export const getPage = (key) => (PAGES.includes(key) ? read(key + ".json") : null);
/** The four stories that came with the site. They show until a post with the same address is saved in the admin. */
export const samplePosts = () => read("_posts.json") || [];

export const pageMetadata = (p) => (p ? { title: p.title, description: p.description || undefined, robots: p.robots || undefined, alternates: { canonical: p.route } } : {});

/** FAQ structured data, always built from the questions that are visible on the page. */
export function faqSchema(html) {
  const text = (s) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
  const qs = [...String(html).matchAll(/<details[^>]*name="faq[^>]*>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)].map((m) => ({ "@type": "Question", name: text(m[1]), acceptedAnswer: { "@type": "Answer", text: text(m[2]) } }));
  return qs.length ? { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: qs } : null;
}
