const createNextIntlPlugin = require('next-intl/plugin')
const { securityHeaderRules } = require('./lib/security-headers')
const withNextIntl = createNextIntlPlugin('./i18n/request.ts')

function isSearchIndexingEnabled() {
  if (process.env.DISABLE_SEARCH_INDEXING === 'true') return false
  if (process.env.ENABLE_SEARCH_INDEXING === 'true') return true
  return process.env.VERCEL_ENV === 'production'
}

const staticAssetCacheHeaders = [
  {
    source: '/videos/:path*',
    headers: [
      { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
    ],
  },
  {
    source: '/trading/logo/:path*',
    headers: [
      { key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=86400' },
    ],
  },
  {
    source: '/group/logo/:path*',
    headers: [
      { key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=86400' },
    ],
  },
  {
    source: '/tritonis-shop/logo/:path*',
    headers: [
      { key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=86400' },
    ],
  },
  {
    source: '/trading/:path*.jpg',
    headers: [
      { key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=86400' },
    ],
  },
  {
    source: '/trading/:path*.png',
    headers: [
      { key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=86400' },
    ],
  },
  {
    source: '/trading/:path*.webp',
    headers: [
      { key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=86400' },
    ],
  },
  {
    source: '/llms.txt',
    headers: [
      { key: 'Cache-Control', value: 'public, max-age=86400' },
      { key: 'Content-Type', value: 'text/plain; charset=utf-8' },
    ],
  },
]

// HSTS seulement derriere HTTPS : production Vercel, ou SECURITY_HSTS=true
// pour un autre hebergement HTTPS. Jamais sur le conteneur HTTP local.
function isHstsEnabled() {
  if (process.env.SECURITY_HSTS === 'false') return false
  if (process.env.SECURITY_HSTS === 'true') return true
  return process.env.VERCEL_ENV === 'production'
}

function securityRules() {
  const prefix = isSearchIndexingEnabled()
    ? []
    : [['X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet, noimageindex']]
  return securityHeaderRules({
    hsts: isHstsEnabled(),
    production: process.env.NODE_ENV === 'production',
    prefix,
  })
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep default build id behavior (Next falls back to nanoid).
  // Standalone is used only by the engineering Docker build.
  // A normal next build, including Vercel, leaves this unset.
  ...(process.env.DOCKER_BUILD === "1" ? { output: "standalone" } : {}),
  poweredByHeader: false,
  async headers() {
    return [...staticAssetCacheHeaders, ...securityRules()]
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.public.blob.vercel-storage.com',
      },
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
      },
      {
        protocol: 'https',
        hostname: '**.blob.vercel-storage.com',
      },
      {
        protocol: 'https',
        hostname: '*.blob.vercel-storage.com',
      },
      {
        protocol: 'https',
        hostname: 'uqs6nugerqsvd92l.public.blob.vercel-storage.com',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'flagcdn.com',
      },
    ],
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 80, 96, 128, 256, 384, 512],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  async redirects() {
    return [
      { source: "/cars/showroom", destination: "/cars/vehicules", permanent: true },
      { source: "/showroom", destination: "/cars/vehicules", permanent: true },
      { source: "/gros/fournisseurs", destination: "/gros/politique", permanent: true },
      { source: "/shop/fournisseurs", destination: "/shop/politique", permanent: true },
      { source: "/cars/guide", destination: "/cars", permanent: false },
      { source: "/admin/amen/cars", destination: "/admin/cars", permanent: false },
      { source: "/admin/amen/cars/:path*", destination: "/admin/cars/:path*", permanent: false },
      { source: "/admin/amen/shop", destination: "/admin/gros", permanent: false },
      { source: "/admin/amen/shop/:path*", destination: "/admin/gros/:path*", permanent: false },
      { source: "/admin/amen/gros", destination: "/admin/gros", permanent: false },
      { source: "/admin/amen/gros/:path*", destination: "/admin/gros/:path*", permanent: false },
    ]
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
    optimizePackageImports: [
      'lucide-react',
      'date-fns',
      '@radix-ui/react-select',
      '@radix-ui/react-slot',
      '@radix-ui/react-dropdown-menu',
    ],
  },
  // Désactiver le cache en développement pour forcer le rechargement
  ...(process.env.NODE_ENV === 'development' && {
    onDemandEntries: {
      maxInactiveAge: 25 * 1000,
      pagesBufferLength: 2,
    },
  }),
}

module.exports = withNextIntl(nextConfig)
