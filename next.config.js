/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },  // ← suas imagens
      // adicione outros domínios se usar outros CDNs
    ],
  },
  // Para admin.html funcionar como página estática
  trailingSlash: true,  // opcional, ajuda em alguns hosts
}

module.exports = nextConfig
