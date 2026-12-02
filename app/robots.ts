import { MetadataRoute } from 'next'
import { isSearchIndexingEnabled } from '@/lib/search-indexing'
import { getAmenGroupSiteUrl, getFcrSiteUrl } from '@/lib/amen-host'

export default function robots(): MetadataRoute.Robots {
  if (!isSearchIndexingEnabled()) {
    return {
      rules: {
        userAgent: '*',
        disallow: '/',
      },
    }
  }

  const tradingUrl = process.env.NEXT_PUBLIC_TRADING_URL || 'https://www.tritonismotors.com'
  const fcrUrl = getFcrSiteUrl()
  const groupUrl = getAmenGroupSiteUrl()
  const carsUrl = process.env.NEXT_PUBLIC_CARS_URL || 'https://cars.amenglobal.tn'
  const grosUrl = process.env.NEXT_PUBLIC_SHOP_URL || process.env.NEXT_PUBLIC_GROS_URL || 'https://shop.amenglobal.tn'
  const tritonisShopUrl = process.env.NEXT_PUBLIC_TRITONIS_SHOP_URL || 'https://shop.tritonis.ca'
  
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin/',
          '/api/',
          '/_next/',
          '/login',
          '/login/',
          '/dev-login',
          '/dev-login/',
          '/amen/access',
          '/amen/access/',
          '/amen/dashboard',
          '/amen/dashboard/',
          '/panier',
          '/checkout',
          '/compte',
          '/gros/compte',
          '/gros/panier',
          '/tritonis-shop/compte',
          '/tritonis-shop/panier',
          '/tritonis-shop/checkout',
        ],
      },
    ],
    sitemap: [
      `${groupUrl}/sitemap.xml`,
      `${tradingUrl}/trading/sitemap.xml`,
      `${fcrUrl}/sitemap.xml`,
      `${carsUrl}/sitemap.xml`,
      `${grosUrl}/sitemap.xml`,
      `${tritonisShopUrl}/sitemap.xml`,
    ],
  }
}
