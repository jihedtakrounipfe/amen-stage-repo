import type { Metadata } from "next"

import { Outfit } from "next/font/google"

import { NextIntlClientProvider } from "next-intl"

import { cookies } from "next/headers"

import { getAmenGroupSiteUrl } from "@/lib/amen-host"

import { isSearchIndexingEnabled } from "@/lib/search-indexing"

import {

  GROUP_ICONS_BASE,

  SITE_ICON_CACHE,

  siteIconUrl,

  standardSiteIcons,

} from "@/lib/site-icons"

import "../styles/hide-page-scrollbar.css"

import "./group.css"



export const dynamic = "force-dynamic"



const groupIcons = standardSiteIcons(GROUP_ICONS_BASE, SITE_ICON_CACHE.group, true)



const groupSans = Outfit({

  subsets: ["latin"],

  weight: ["400", "500", "600", "700"],

  variable: "--font-group-sans",

  display: "swap",

})



export const metadata: Metadata = {

  title: {

    default: "Amen Global — Groupe commercial",

    template: "%s | Amen Global",

  },

  description:

    "Portail officiel du groupe Amen : assistance FCR et sourcing automobile, vente en gros Amen Shop, véhicules Amen Cars en Tunisie.",

  keywords: [

    "Amen Global",

    "groupe Amen",

    "amenglobal.tn",

    "FCR Tunisie",

    "Amen Shop",

    "Amen Cars",

    "sourcing automobile",

    "vente en gros Tunisie",

  ],

  metadataBase: new URL(getAmenGroupSiteUrl()),

  icons: groupIcons,

  openGraph: {

    type: "website",

    locale: "fr_FR",

    url: getAmenGroupSiteUrl(),

    siteName: "Amen Global",

    title: "Amen Global — Trois portails, zéro détour",

    description:

      "Assistance auto, commerce en gros ou détail, voitures d'occasion — chaque métier a son site. Trouvez votre portail Amen.",

    images: [

      {

        url: siteIconUrl(GROUP_ICONS_BASE, "icon-512.png", SITE_ICON_CACHE.group),

        width: 512,

        height: 512,

        alt: "Amen Global",

      },

    ],

  },

  twitter: {

    card: "summary",

    title: "Amen Global — Groupe commercial",

    description: "FCR, Shop et Cars — les portails du groupe Amen.",

    images: [siteIconUrl(GROUP_ICONS_BASE, "icon-512.png", SITE_ICON_CACHE.group)],

  },

  robots: isSearchIndexingEnabled()

    ? { index: true, follow: true }

    : { index: false, follow: false, noarchive: true, nosnippet: true, noimageindex: true },

}



async function getGroupLocaleMessages(locale: string) {

  const validLocale = ["fr", "en", "ar"].includes(locale) ? locale : "fr"

  return {

    group: (await import(`@/messages/${validLocale}/group.json`)).default,

  }

}



export default async function GroupLayout({ children }: { children: React.ReactNode }) {

  const cookieStore = await cookies()

  const locale = cookieStore.get("NEXT_LOCALE")?.value || "fr"

  const messages = await getGroupLocaleMessages(locale)



  return (

    <NextIntlClientProvider locale={locale} messages={messages}>

      <div

        className={`${groupSans.variable} font-[family-name:var(--font-group-sans)]`}

      >

        {children}

      </div>

    </NextIntlClientProvider>

  )

}


