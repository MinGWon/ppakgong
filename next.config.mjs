/** @type {import('next').NextConfig} */
const nextConfig = {
  // Force production URLs even in development
  assetPrefix: process.env.NODE_ENV === 'production' ? 'https://checkclient.2check.io' : undefined,
  env: {
    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL || 'https://checkclient.2check.io',
  },
};

export default nextConfig;
