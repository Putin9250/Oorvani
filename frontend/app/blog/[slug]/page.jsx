import { notFound } from "next/navigation";
import StaticPage from "../../../lib/StaticPage";
import { withSeo } from "../../../lib/api";
import { allPosts, buildPostPage, findPost, postMetadata } from "../../../lib/blog";

export const revalidate = 30; // scheduled posts appear within 30 seconds of their time
export const generateStaticParams = async () => (await allPosts()).map((p) => ({ slug: p.slug }));
export async function generateMetadata({ params }) {
  const { slug } = await params, post = await findPost(slug);
  return post ? withSeo(postMetadata(post), "/blog/" + slug) : { title: "Story not found | Oorvani", robots: { index: false } };
}
export default async function Page({ params }) {
  const post = await findPost((await params).slug);
  if (!post) notFound();
  return <StaticPage {...await buildPostPage(post)} />;
}
