import StaticPage from "../../lib/StaticPage";
import { getPage, pageMetadata } from "../../lib/content";
import { fillHome, getProducts } from "../../lib/shop";

export const revalidate = 30;
export const generateMetadata = () => pageMetadata(getPage("home"));
export default async function Home() {
  const home = getPage("home");
  const products = (await getProducts()).filter((p) => p.active !== false);
  return <StaticPage page={{ ...home, body: fillHome(home.body, products) }} />;
}
