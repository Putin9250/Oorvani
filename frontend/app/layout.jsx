import { SITE_URL } from "../lib/site";
import { versioned } from "../lib/StaticPage";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  icons: { icon: [{ url: "/assets/favicon-48.png", sizes: "48x48" }, { url: "/assets/favicon-192.png", sizes: "192x192" }], apple: "/assets/apple-touch-icon.png" },
};
export const viewport = { width: "device-width", initialScale: 1, themeColor: "#F4EFE6", colorScheme: "light" };

export default function RootLayout({ children }) {
  return (
    <html lang="en-IN">
      <head>
        <link rel="preload" href="/assets/fonts/manrope.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preload" href="/assets/fonts/archivo-black.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="stylesheet" href={versioned("/assets/style.css")} />
      </head>
      <body id="top" suppressHydrationWarning>{children}</body>
    </html>
  );
}
