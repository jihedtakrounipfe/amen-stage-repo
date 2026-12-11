'use client'

import Script from 'next/script'

interface GoogleAnalyticsProps {
  measurementId: string
}

export function GoogleAnalytics({ measurementId }: GoogleAnalyticsProps) {
  // Identifiant injecté dans un script inline : format GA4 strict uniquement.
  if (!measurementId || !/^G-[A-Z0-9]{4,20}$/.test(measurementId.trim())) {
    return null
  }
  measurementId = measurementId.trim()

  return (
    <>
      <Script
        id={`gtag-js-${measurementId}`}
        strategy="lazyOnload"
        src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
      />
      <Script
        id={`gtag-init-${measurementId}`}
        strategy="lazyOnload"
        dangerouslySetInnerHTML={{
          __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${measurementId}', { send_page_view: true });
          `,
        }}
      />
    </>
  )
}
