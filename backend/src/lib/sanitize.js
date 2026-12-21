// Small allow-list HTML sanitiser for blog content written in the admin editor (no extra dependency).
const TAGS = new Set(["p", "h2", "h3", "h4", "ul", "ol", "li", "a", "strong", "b", "em", "i", "u", "br", "hr", "img", "blockquote", "figure", "figcaption"]);
const VOID = new Set(["br", "hr", "img"]);
const safeUrl = (u) => /^(https?:\/\/|mailto:|\/|#)/i.test(u.trim()) && !/^\s*(javascript|data|vbscript):/i.test(u);
const attr = (s, name) => {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(s);
  return m ? m[1] ?? m[2] ?? m[3] ?? "" : "";
};
const esc = (s) => s.replace(/&(?!#?\w+;)/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function sanitizeHtml(html = "") {
  let s = String(html).slice(0, 200_000);
  s = s.replace(/<(script|style|iframe|object|embed|svg|math)\b[\s\S]*?<\/\1\s*>/gi, "");
  return s.replace(/<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>|</g, (m, close, tag, rest) => {
    if (m === "<") return "&lt;";
    if (m.startsWith("<!--")) return "";
    tag = tag.toLowerCase();
    if (!TAGS.has(tag)) return "";
    if (close) return VOID.has(tag) ? "" : `</${tag}>`;
    if (tag === "a") {
      const href = attr(rest, "href");
      return safeUrl(href) ? `<a href="${esc(href)}" rel="noopener"${/^https?:/i.test(href) ? ' target="_blank"' : ""}>` : "<a>";
    }
    if (tag === "img") {
      const src = attr(rest, "src");
      return safeUrl(src) ? `<img src="${esc(src)}" alt="${esc(attr(rest, "alt"))}" loading="lazy">` : "";
    }
    return `<${tag}>`;
  });
}
