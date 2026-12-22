import { notFound } from "next/navigation";
import StaticPage from "../../../lib/StaticPage";
import { getSettings, withSeo } from "../../../lib/api";
import { getPage } from "../../../lib/content";
import { shareImage } from "../../../lib/img";
import { shippingText } from "../../../lib/policies";
import { crumbs, fillShop, getCollections } from "../../../lib/shop";
import { abs, inr } from "../../../lib/site";

export const revalidate = 30;
export const generateStaticParams = async () => (await getCollections()).map((c) => ({ slug: c.slug }));
const find = async (slug) => (await getCollections()).find((c) => c.slug === slug);

export async function generateMetadata({ params }) {
  const { slug } = await params, c = await find(slug);
  if (!c) return { title: "Collection not found | Oorvani", robots: { index: false } };
  const low = Math.min(...c.products.map((p) => p.price)), s = await getSettings();
  return withSeo({
    title: c.seoTitle || `${c.name} | Oorvani`,
    description: c.seoDescription || c.intro?.slice(0, 160) || `Shop ${c.products.length} ${c.name === "Sale" ? "styles on sale" : c.name === "New Arrivals" ? "new arrivals" : c.name.toLowerCase()} from Oorvani, from ${inr(low)}. ${c.products.slice(0, 2).map((p) => p.name).join(", ")} and more. ${shippingText(s)}.`.slice(0, 165),
    openGraph: { images: [abs(shareImage(c.image || c.products[0].images[0]))] },
  }, "/collections/" + slug);
}
export default async function Page({ params }) {
  const { slug } = await params, [cols, s] = await Promise.all([getCollections(), getSettings()]), c = cols.find((x) => x.slug === slug);
  if (!c) notFound();
  const list = { "@context": "https://schema.org", "@type": "ItemList", name: c.name, itemListElement: c.products.slice(0, 24).map((p, i) => ({ "@type": "ListItem", position: i + 1, url: abs("/product/" + p.slug) })) };
  return <StaticPage body={fillShop(getPage("shop").body, { cols, products: c.products, collection: c, s })} jsonld={[crumbs([["Home", "/"], ["Shop", "/shop"], [c.name, "/collections/" + slug]]), list]} />;
}
