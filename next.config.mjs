/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Keep free-tier function sizes small; explicit maxDuration set per route.
  experimental: {
    typedRoutes: false,
  },
};

export default nextConfig;