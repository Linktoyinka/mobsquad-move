import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The MongoDB driver stays a server-only require instead of being bundled.
  serverExternalPackages: ['mongodb'],
};

export default nextConfig;
