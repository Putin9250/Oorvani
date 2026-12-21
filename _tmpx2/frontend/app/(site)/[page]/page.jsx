import { notFound } from "next/navigation";
import StaticPage from "../../../lib/StaticPage";
import { getPage, listKeys, pageMetadata } from "../../../lib/content";

export const dynamicParams = false;
const prefix = "";
const keyOf = (v) => prefix + v;

export function generateStaticParams() {
  return listKeys(prefix).filter((k) => k !== "home" && !k.includes("__")).map((k) => ({ page: k.slice(prefix.length) }));
}
export async function generateMetadata({ params }) {
  const { page: slug } = await params;
  return pageMetadata(getPage(keyOf(slug)));
}
export default async function Page({ params }) {
  const { page: slug } = await params;
  if (slug === "home" || slug.includes("__")) notFound();
  const page = getPage(keyOf(slug));
  if (!page) notFound();
  return <StaticPage page={page} />;
}
