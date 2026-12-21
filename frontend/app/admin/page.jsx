import Script from "next/script";

export const metadata = { title: "Oorvani Admin", robots: { index: false, follow: false } };

// Only public values here. The admin key is typed in the browser and never stored on the server.
const cfg = {
  api: "", // same-origin: next.config.mjs forwards /api/* to the backend
  cloud: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "",
  preset: process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET || "",
};

export default function AdminPage() {
  return (
    <>
      <link rel="stylesheet" href="/admin/admin.css" />
      <div id="adm" className="adm" />
      <script dangerouslySetInnerHTML={{ __html: `window.ADMIN_CFG=${JSON.stringify(cfg)};` }} />
      <Script src="/admin/admin.js" strategy="afterInteractive" />
    </>
  );
}
