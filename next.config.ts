import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  poweredByHeader: false,
  devIndicators: false,
  experimental: {
    serverActions: {
      allowedOrigins: [
        'labs.rpsleague.fi',
        'labs.rpsleague.fi:443',
        'localhost:3000'
      ]
    }
  }
}

export default nextConfig
