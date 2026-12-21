import StaticPage from "../lib/StaticPage";
import { getPage, pageMetadata } from "../lib/content";

export const generateMetadata = () => pageMetadata(getPage("home"));
export default function Home() {
  return <StaticPage page={getPage("home")} />;
}
