import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The MongoDB driver stays a server-only require instead of being bundled.
  serverExternalPackages: ['mongodb'],
  // The CSS is a few kilobytes: inline it so the first paint waits for no stylesheet request.
  experimental: { inlineCss: true },
};

export default nextConfig;
