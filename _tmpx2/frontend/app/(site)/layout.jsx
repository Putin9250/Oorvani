import Script from "next/script";
import { getProducts, toClient } from "../../lib/shop";

// Public (browser-safe) config only. Never put secrets here.
const publicConfig = {
  api: process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000",
  clerkKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || "",
};
const safe = (o) => JSON.stringify(o).replace(/</g, "\\u003c");

export const revalidate = 30;

export default async function SiteLayout({ children }) {
  const products = (await getProducts()).filter((p) => p.active !== false).map(toClient);
  return (
    <>
      {children}
      <script dangerouslySetInnerHTML={{ __html: `window.OORVANI=${safe(publicConfig)};window.OORVANI_PRODUCTS=${safe(products)};` }} />
      <Script src="/assets/main.js" strategy="afterInteractive" />
    </>
  );
}
