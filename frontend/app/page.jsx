import StaticPage from "../lib/StaticPage";
import { getSettings, withSeo } from "../lib/api";
import { faqSchema, getPage, pageMetadata } from "../lib/content";
import { upgradeImgs } from "../lib/img";
import { fillHome, getCollections, getProducts } from "../lib/shop";
import { abs, SITE_URL } from "../lib/site";
import { shippingText } from "../lib/policies";

export const revalidate = 30;
export const generateMetadata = async () => {
  const m = pageMetadata(getPage("home")), s = await getSettings(), say = (t) => (typeof t === "string" ? t.replace("Free shipping across India.", shippingText(s) + ".") : t);
  return withSeo({ ...m, description: say(m.description), openGraph: m.openGraph && { ...m.openGraph, description: say(m.openGraph.description) }, twitter: m.twitter && { ...m.twitter, description: say(m.twitter.description) } }, "/");
};
export default async function Home() {
  const [s, cols, products] = await Promise.all([getSettings(), getCollections(), getProducts()]), st = s.store;
  let body = fillHome(getPage("home").body, cols, s, products);
  const cut = body.indexOf('id="categories"');
  body = upgradeImgs(body.slice(0, cut), "(max-width:900px) 270px, 420px") + upgradeImgs(body.slice(cut), "(max-width:900px) 24vw, 220px");
  const sameAs = Object.values(s.social).filter(Boolean);
  const org = { "@context": "https://schema.org", "@type": "Organization", name: "Oorvani", url: SITE_URL, logo: abs("/assets/favicon-512.png"), ...(st.legalName && { legalName: st.legalName }), ...(st.email && { email: st.email }), ...(st.phone && { telephone: st.phone }), ...(sameAs.length && { sameAs }) };
  const site = { "@context": "https://schema.org", "@type": "WebSite", name: s.siteName, url: SITE_URL, potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: SITE_URL + "/shop?q={search_term_string}" }, "query-input": "required name=search_term_string" } };
  return <StaticPage body={body} jsonld={[org, site, faqSchema(body)]} />;
}
