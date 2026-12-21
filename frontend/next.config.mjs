const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5050").replace(/\/$/, "");

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  devIndicators: false, // hides the floating Next.js badge in development
  async redirects() {
    // Old static URLs (about.html, product/x.html) keep working and pass SEO value to the clean URLs.
    return [
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/:path(.+)\\.html", destination: "/:path", permanent: true },
    ];
  },
  async rewrites() {
    // The admin panel and uploaded images call the API through this same-origin path (no CORS, works on Render too).
    return [{ source: "/api/:path*", destination: `${API}/api/:path*` }];
  },
};
export default nextConfig;
