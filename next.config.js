/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',           // ← OBRIGATÓRIO para GitHub Pages
  trailingSlash: true,        // ← Recomendado
  images: {
    unoptimized: true,        // ← OBRIGATÓRIO (next/image não otimiza em export estático)
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
    ],
  },
}
module.exports = nextConfig
