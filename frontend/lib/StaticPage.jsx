import SiteScripts from "./SiteScripts";

// Renders a storefront page fragment. The markup is generated from our own static pages (trusted, build-time content).
export default function StaticPage({ page }) {
  return (
    <>
      {page.jsonld.map((j, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: j }} />
      ))}
      <div style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: page.body }} />
      <SiteScripts />
    </>
  );
}
