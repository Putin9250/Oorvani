import { notFound } from "next/navigation";
import StaticPage from "../../lib/StaticPage";
import { getPage, listKeys, pageMetadata } from "../../lib/content";
import { withSeo } from "../../lib/cms";
import { fillBlogIndex } from "../../lib/blog";

export const dynamicParams = false;
export const revalidate = 30; // SEO changes and new blog posts show within 30 seconds
const prefix = "";
const keyOf = (v) => prefix + v;

export function generateStaticParams() {
  return listKeys(prefix).filter((k) => k !== "home" && !k.includes("__")).map((k) => ({ page: k.slice(prefix.length) }));
}
export async function generateMetadata({ params }) {
  const { page: slug } = await params;
  const p = getPage(keyOf(slug));
  return withSeo(pageMetadata(p), p?.route || "/" + slug);
}
export default async function Page({ params }) {
  const { page: slug } = await params;
  if (slug === "home" || slug.includes("__")) notFound();
  const page = getPage(keyOf(slug));
  if (!page) notFound();
  return <StaticPage page={slug === "blog" ? { ...page, body: await fillBlogIndex(page.body) } : page} />;
}
