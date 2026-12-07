/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // On Vercel, vercel.json routes /api to the FastAPI service. Elsewhere Next proxies it.
  async rewrites() {
    if (process.env.VERCEL) return [];
    const backend = process.env.BACKEND_URL || "http://127.0.0.1:8000";
    return [{ source: "/api/v1/:path*", destination: `${backend}/api/v1/:path*` }];
  },
};

module.exports = nextConfig;
