const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5050").replace(/\/$/, "");
const site = process.env.NEXT_PUBLIC_SITE_URL || "", ownDomain = /^https:\/\//.test(site) && !/onrender\.com|localhost/.test(site) ? site.replace(/\/$/, "") : "";
const clerk = (() => { try { return "https://" + atob((process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || "").split("_")[2]).replace(/\$$/, ""); } catch { return ""; } })();
const dev = process.env.NODE_ENV !== "production";

// What the pages may load. Next.js needs inline scripts on cached pages, so 'unsafe-inline' stays for scripts.
const full = [
  "default-src 'self'", "base-uri 'self'", "object-src 'none'", "frame-ancestors 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""} ${clerk} https://challenges.cloudflare.com https://checkout.razorpay.com https://www.googletagmanager.com`,
  "style-src 'self' 'unsafe-inline'", "font-src 'self' data:", "img-src 'self' data: blob: https:",
  `connect-src 'self' ${API} ${clerk} https://clerk-telemetry.com https://*.razorpay.com https://*.google-analytics.com https://*.googletagmanager.com${dev ? " ws:" : ""}`,
  "frame-src 'self' https://challenges.cloudflare.com https://*.razorpay.com", "worker-src 'self' blob:",
].join("; ").replace(/ {2,}/g, " ");
const admin = `default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob: https:; connect-src 'self' https://api.cloudinary.com https://*.amazonaws.com${dev ? " ws:" : ""}`;
const h = (key, value) => ({ key, value });
const common = [
  h("Strict-Transport-Security", "max-age=31536000; includeSubDomains"), h("X-Content-Type-Options", "nosniff"), h("Referrer-Policy", "strict-origin-when-cross-origin"),
  h("Permissions-Policy", 'camera=(), microphone=(), geolocation=(), payment=(self "https://checkout.razorpay.com" "https://api.razorpay.com")'),
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  devIndicators: false, // hides the floating Next.js badge in development
  staticPageGenerationTimeout: 240, // a free backend can need a minute to wake up during a build
  async headers() {
    return [
      { source: "/:path*", headers: common },
      // The basics are always enforced. The full list only reports problems until CSP_ENFORCE=1 is set (do that after one real sign-in and one test payment show no warnings in the browser console).
      { source: "/((?!admin).*)", headers: [h("X-Frame-Options", "SAMEORIGIN"), ...(process.env.CSP_ENFORCE === "1" ? [h("Content-Security-Policy", full)] : [h("Content-Security-Policy", "object-src 'none'; base-uri 'self'; frame-ancestors 'self'"), h("Content-Security-Policy-Report-Only", full)])] },
      { source: "/admin", headers: [h("X-Frame-Options", "DENY"), h("Content-Security-Policy", admin), h("Cache-Control", "private, no-store")] },
      { source: "/product-images/:path*", headers: [h("Cache-Control", "public, max-age=2592000, stale-while-revalidate=604800")] },
      { source: "/assets/fonts/:path*", headers: [h("Cache-Control", "public, max-age=31536000, immutable")] },
      { source: "/assets/:path*", headers: [h("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800")] },
      { source: "/assets/:path*", has: [{ type: "query", key: "v" }], headers: [h("Cache-Control", "public, max-age=31536000, immutable")] },
      { source: "/admin/:path+", has: [{ type: "query", key: "v" }], headers: [h("Cache-Control", "public, max-age=31536000, immutable")] },
    ];
  },
  async redirects() {
    return [
      // Once the shop has its own domain, the onrender.com address sends everyone there.
      ...(ownDomain ? [{ source: "/:path((?!api/).*)", has: [{ type: "host", value: "(?<sub>.+)\\.onrender\\.com" }], destination: ownDomain + "/:path", permanent: true }] : []),
      { source: "/shop", has: [{ type: "query", key: "cat", value: "(?<cat>[a-z0-9-]+)" }], destination: "/collections/:cat", permanent: true },
      { source: "/Prouct Image/:name(.+)\\.png", destination: "/product-images/:name-png.jpg", permanent: true },
      { source: "/Prouct Image/:name*", destination: "/product-images/:name*", permanent: true },
      { source: "/Prouct%20Image/:name(.+)\\.png", destination: "/product-images/:name-png.jpg", permanent: true },
      { source: "/Prouct%20Image/:name*", destination: "/product-images/:name*", permanent: true },
      // Old static addresses (about.html, product/x.html) keep working and pass their SEO value on.
      { source: "/:p(help|faqs)", destination: "/faq", permanent: true },
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/:path(.+)\\.html", destination: "/:path", permanent: true },
    ];
  },
  async rewrites() {
    // The admin calls the API through this same-origin path, which also lets its session cookie stay private to this site.
    return [{ source: "/api/:path*", destination: `${API}/api/:path*` }];
  },
};
export default nextConfig;
