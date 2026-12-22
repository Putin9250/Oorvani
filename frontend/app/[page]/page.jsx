import { notFound } from "next/navigation";
import StaticPage from "../../lib/StaticPage";
import { getSettings, withSeo } from "../../lib/api";
import { fillBlogIndex } from "../../lib/blog";
import { faqSchema, getPage, pageMetadata, PAGES } from "../../lib/content";
import { fillFaq } from "../../lib/faq";
import { fillPolicy, shippingText } from "../../lib/policies";
import { contactTiles } from "../../lib/shell";
import { fillShop, getCollections, getProducts } from "../../lib/shop";
import { esc } from "../../lib/site";
import { STATES } from "../../lib/states";

// Unknown addresses end in notFound() below. (Do not set dynamicParams = false: pages refreshed from the admin would then answer 404.)
export const revalidate = 30;
export const generateStaticParams = () => PAGES.filter((k) => k !== "home").map((page) => ({ page }));
export async function generateMetadata({ params }) {
  const { page } = await params;
  if (page === "home" || !getPage(page)) return { title: "Page not found | Oorvani", robots: { index: false } };
  return withSeo(pageMetadata(getPage(page)), "/" + page);
}

const POLICIES = ["privacy", "terms", "shipping", "returns", "refunds"];
async function fill(slug, body) {
  const s = await getSettings();
  if (POLICIES.includes(slug)) return fillPolicy(slug, body, s);
  if (slug === "blog") return fillBlogIndex(body);
  if (slug === "shop") return fillShop(body, { cols: await getCollections(), products: await getProducts(), s });
  if (slug === "faq") return fillFaq(body, s);
  if (slug === "contact") return body.replace("{{CONTACT_TILES}}", () => contactTiles(s.store));
  if (slug === "about") return body.replace("{{STORY}}", () => (s.store.story ? `<h2>Our story</h2>${s.store.story.split(/\n{2,}/).map((p) => `<p>${esc(p)}</p>`).join("")}` : ""));
  if (slug === "checkout") {
    if (!s.payments.codEnabled) body = body.replace(/<div class="pay-opt"><label><input type="radio" name="pay" value="cod">[\s\S]*?<\/div>/, "");
    const area = s.delivery.states?.length ? s.delivery.states : STATES;
    return body.replace("{{STATES}}", area.map((x) => `<option${area.length === 1 ? " selected" : ""}>${x}</option>`).join(""))
      .replace("{{TEST_NOTE}}", s.testPayments ? '<p class="test-note">Payments are in test mode: no real money is taken for online payments.</p>' : "")
      .replace("{{CO_TERMS}}", () => `${esc(shippingText(s))}. Returns and exchanges within 7 days of delivery. By ordering you agree to our <a class="link-s" href="/terms">terms</a> and <a class="link-s" href="/returns">returns policy</a>.`);
  }
  return body;
}
export default async function Page({ params }) {
  const { page: slug } = await params, page = slug === "home" ? null : getPage(slug);
  if (!page) notFound();
  const body = await fill(slug, page.body);
  return <StaticPage body={body} jsonld={[faqSchema(body)]} />;
}
