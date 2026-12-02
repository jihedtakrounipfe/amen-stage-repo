import type { Metadata } from "next"
import { NextIntlClientProvider } from 'next-intl'
import { cookies } from 'next/headers'

// Force dynamic rendering to read cookies on each request
export const dynamic = 'force-dynamic'

async function getLocaleMessages(locale: string) {
  const validLocale = ['fr', 'en', 'ar'].includes(locale) ? locale : 'fr'
  
  return {
    common: (await import(`@/messages/${validLocale}/common.json`)).default.common,
    navigation: (await import(`@/messages/${validLocale}/common.json`)).default.navigation,
    footer: (await import(`@/messages/${validLocale}/common.json`)).default.footer,
    trading: (await import(`@/messages/${validLocale}/trading.json`)).default,
    vehicles: (await import(`@/messages/${validLocale}/vehicles.json`)).default,
    amen: (await import(`@/messages/${validLocale}/amen.json`)).default,
  }
}

export default async function OperationLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Get locale from cookie or use default
  const cookieStore = await cookies()
  const locale = cookieStore.get('NEXT_LOCALE')?.value || 'fr'
  
  // Load messages for the selected locale
  const messages = await getLocaleMessages(locale)
  
  return (
    <NextIntlClientProvider messages={messages} locale={locale}>
      <div className="amen-site fcr-site min-h-screen bg-amen-bg text-amen-text-dark">
        {/* Pas de Header ni Footer pour les pages d'opération */}
        {children}
      </div>
    </NextIntlClientProvider>
  )
}
