import { notFound } from "next/navigation";
import StaticPage from "../../../lib/StaticPage";
import { pageMetadata } from "../../../lib/content";
import { withSeo } from "../../../lib/cms";
import { buildProductPage, getProducts } from "../../../lib/shop";

export const revalidate = 30; // new / edited products appear within 30 seconds, no rebuild needed

export async function generateStaticParams() {
  return (await getProducts()).map((p) => ({ slug: p.slug }));
}
export async function generateMetadata({ params }) {
  const { slug } = await params;
  return withSeo(pageMetadata(await buildProductPage(slug)), "/product/" + slug);
}
export default async function Page({ params }) {
  const { slug } = await params;
  const page = await buildProductPage(slug);
  if (!page) notFound();
  return <StaticPage page={page} />;
}
