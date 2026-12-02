/** Versions cache-bust des favicons (alignées sur les scripts regenerate-*-favicons). */
export const SITE_ICON_CACHE = {
  group: "v=2",
  cars: "v=2",
  shop: "v=7",
  amen: "v=3",
  trading: "v=44",
  tritonisShop: "v=8",
} as const

export function siteIconUrl(base: string, file: string, cache: string) {
  return `${base}/${file}?${cache}`
}

export const GROUP_ICONS_BASE = "/group/logo/icons"
export const CARS_ICONS_BASE = "/cars/logo/icons"
export const SHOP_ICONS_BASE = "/shop/logo/icons"
export const AMEN_ICONS_BASE = "/amen/logo/icons"
export const TRADING_ICONS_BASE = "/trading/logo/icons"
export const TRITONIS_SHOP_ICONS_BASE = "/tritonis-shop/logo/icons"

export function standardSiteIcons(base: string, cache: string, include512 = false) {
  const icon = [
    { url: siteIconUrl(base, "favicon-32x32.png", cache), sizes: "32x32", type: "image/png" },
    { url: siteIconUrl(base, "favicon-48x48.png", cache), sizes: "48x48", type: "image/png" },
    { url: siteIconUrl(base, "favicon-96x96.png", cache), sizes: "96x96", type: "image/png" },
    { url: siteIconUrl(base, "icon-192.png", cache), sizes: "192x192", type: "image/png" },
  ]
  if (include512) {
    icon.push({
      url: siteIconUrl(base, "icon-512.png", cache),
      sizes: "512x512",
      type: "image/png",
    })
  }
  return {
    icon,
    apple: [
      {
        url: siteIconUrl(base, "apple-touch-icon.png", cache),
        sizes: "180x180",
        type: "image/png",
      },
    ],
    shortcut: [siteIconUrl(base, "favicon-48x48.png", cache)],
  }
}
