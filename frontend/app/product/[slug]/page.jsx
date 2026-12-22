import { notFound, permanentRedirect } from "next/navigation";
import StaticPage from "../../../lib/StaticPage";
import { getSettings, withSeo } from "../../../lib/api";
import { shareImage } from "../../../lib/img";
import { buildProductPage, findProduct, getProducts, productDescription } from "../../../lib/shop";
import { abs } from "../../../lib/site";

export const revalidate = 30;
// Only the newest products are built ahead. The rest are built on their first visit and then kept, so a big catalogue never slows the deploy.
export const generateStaticParams = async () => (await getProducts()).slice(-48).map((p) => ({ slug: p.slug }));
export async function generateMetadata({ params }) {
  const { slug } = await params, { product: p } = await findProduct(slug);
  if (!p) return { title: "Product not found | Oorvani", robots: { index: false } };
  return withSeo({ title: `${p.name} | Oorvani`, description: productDescription(p, await getSettings()), openGraph: { images: [abs(shareImage(p.images[0]))] } }, "/product/" + slug);
}
export default async function Page({ params }) {
  const { slug } = await params, { product, moved } = await findProduct(slug);
  if (moved && /^\/product\/[a-z0-9-]+$/.test(moved)) permanentRedirect(moved); // the web address was changed in the admin
  if (!product) notFound();
  return <StaticPage {...await buildProductPage(product)} />;
}
