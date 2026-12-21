import { notFound } from "next/navigation";
import StaticPage from "../../../lib/StaticPage";
import { getPage, listKeys, pageMetadata } from "../../../lib/content";
import { getPost, withSeo } from "../../../lib/cms";
import { buildPostPage, postMetadata } from "../../../lib/blog";

export const revalidate = 30; // posts written in the admin appear within 30 seconds
const prefix = "blog__";

export function generateStaticParams() {
  return listKeys(prefix).map((k) => ({ slug: k.slice(prefix.length) }));
}
export async function generateMetadata({ params }) {
  const { slug } = await params;
  const post = await getPost(slug);
  const meta = post ? postMetadata(post) : pageMetadata(getPage(prefix + slug));
  return withSeo(meta, "/blog/" + slug);
}
export default async function Page({ params }) {
  const { slug } = await params;
  const post = await getPost(slug); // a post saved in the admin wins over a bundled sample with the same slug
  if (post) return <StaticPage page={await buildPostPage(post)} />;
  const page = getPage(prefix + slug);
  if (!page) notFound();
  return <StaticPage page={page} />;
}
