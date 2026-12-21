import { notFound } from "next/navigation";
import StaticPage from "../../../../lib/StaticPage";
import { getPage, listKeys, pageMetadata } from "../../../../lib/content";

export const dynamicParams = false;
const prefix = "blog__";
const keyOf = (v) => prefix + v;

export function generateStaticParams() {
  return listKeys(prefix).map((k) => ({ slug: k.slice(prefix.length) }));
}
export async function generateMetadata({ params }) {
  const { slug } = await params;
  return pageMetadata(getPage(keyOf(slug)));
}
export default async function Page({ params }) {
  const { slug } = await params;
  const page = getPage(keyOf(slug));
  if (!page) notFound();
  return <StaticPage page={page} />;
}
