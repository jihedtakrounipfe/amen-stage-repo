import { getRequestConfig } from 'next-intl/server'
import { routing } from './routing'

export default getRequestConfig(async ({ requestLocale }: { requestLocale: Promise<string | undefined> }) => {
  // This typically corresponds to the `[locale]` segment
  let locale: string
  
  try {
    const resolvedLocale = await requestLocale
    locale = resolvedLocale || routing.defaultLocale
  } catch {
    // If requestLocale is not available (e.g., for non-locale routes), use default
    locale = routing.defaultLocale
  }

  // Ensure that a valid locale is used
  if (!routing.locales.includes(locale as any)) {
    locale = routing.defaultLocale
  }

  return {
    locale,
    messages: {
      common: (await import(`../messages/${locale}/common.json`)).default.common,
      navigation: (await import(`../messages/${locale}/common.json`)).default.navigation,
      footer: (await import(`../messages/${locale}/common.json`)).default.footer,
      brand: (await import(`../messages/${locale}/common.json`)).default.brand,
      trading: (await import(`../messages/${locale}/trading.json`)).default,
      vehicles: (await import(`../messages/${locale}/vehicles.json`)).default,
      amen: (await import(`../messages/${locale}/amen.json`)).default,
      cars: (await import(`../messages/${locale}/cars.json`)).default,
      gros: (await import(`../messages/${locale}/gros.json`)).default,
      group: (await import(`../messages/${locale}/group.json`)).default,
    },
  }
})

