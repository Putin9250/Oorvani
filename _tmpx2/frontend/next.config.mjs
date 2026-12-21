/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  async redirects() {
    // Old static URLs (about.html, product/x.html) keep working and pass SEO value to the clean URLs.
    return [
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/:path(.+)\\.html", destination: "/:path", permanent: true },
    ];
  },
};
export default nextConfig;
