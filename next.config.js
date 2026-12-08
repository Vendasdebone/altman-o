/** @type {import('next').NextConfig} */
const nextConfig = {
  // Obrigatório para GitHub Pages (export estático)
  output: 'export',
  
  // Necessário para rotas funcionarem no GitHub Pages
  trailingSlash: true,
  
  // next/image não otimiza em export estático
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
    ],
  },
  
  // Otimiza imports do lucide-react
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
  
  // Headers de cache para assets estáticos
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-DNS-Prefetch-Control', value: 'on' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
      {
        source: '/textures/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/fonts/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
    ];
  },
}

module.exports = nextConfig
