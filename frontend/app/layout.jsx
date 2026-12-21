import Script from "next/script";
import { SITE_URL } from "../lib/content";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  icons: { icon: "/assets/favicon.png" },
};
export const viewport = { width: "device-width", initialScale: 1 };

// Public (browser-safe) config only. Never put secrets here.
const publicConfig = {
  api: process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000",
  clerkKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || "",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en-GB">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&display=swap" rel="stylesheet" />
        <link rel="stylesheet" href="/assets/style.css" />
      </head>
      <body id="top" data-root="/" suppressHydrationWarning>
        {children}
        <script dangerouslySetInnerHTML={{ __html: `window.OORVANI=${JSON.stringify(publicConfig)};` }} />
        <Script src="/assets/main.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
