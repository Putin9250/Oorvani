import Script from "next/script";
import { versioned } from "../../lib/StaticPage";

export const metadata = { title: "Oorvani Admin", robots: { index: false, follow: false } };

const files = ["admin", "admin-photos", "admin-catalogue", "admin-stock", "admin-sales", "admin-content"];
export default function AdminPage() {
  // Loaded one after the other, because each file builds on the first.
  const load = `(${JSON.stringify(files.map((f) => versioned(`/admin/${f}.js`)))}).forEach(function(s,i,a){var e=document.createElement("script");e.src=s;e.async=false;if(i===a.length-1)e.onload=function(){window.A.boot()};document.head.appendChild(e)})`;
  return (
    <>
      <link rel="stylesheet" href={versioned("/admin/admin.css")} />
      <div id="adm" className="adm" />
      <Script id="admin-loader" strategy="afterInteractive">{load}</Script>
    </>
  );
}
