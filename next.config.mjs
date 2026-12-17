const BACKEND_URL = process.env.BACKEND_URL || 'https://speedplus.piyushassudani.in';

/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${BACKEND_URL}/api/:path*` }];
  },
};
export default nextConfig;
