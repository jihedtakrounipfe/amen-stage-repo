import Link from "next/link"
import { ArrowRight, CreditCard, Mail, MapPin, MessageCircle, Phone, Truck } from "lucide-react"
import {
  TRADING_ADDRESS,
  TRADING_EMAIL,
  TRADING_PHONE_DISPLAY,
  TRADING_PHONE_TEL,
  TRADING_WHATSAPP,
} from "@/lib/trading-contact"
import { buildWhatsAppUrl } from "@/lib/whatsapp-messages"
import { TritonisShopPageHero } from "@/components/tritonis-shop/page-hero"
import { tritonisShopPath } from "@/lib/tritonis-shop-path"
import type { Metadata } from "next"
import { TRITONIS_SHOP_NAME } from "@/lib/tritonis-shop"

export const metadata: Metadata = {
  title: "Contact",
  description: `Contactez ${TRITONIS_SHOP_NAME} pour une question sur une commande, une livraison ou un produit.`,
  alternates: { canonical: "/contact" },
}

export default async function TritonisShopContactPage() {
  const catalogHref = await tritonisShopPath("/tritonis-shop/produits")
  const trackHref = await tritonisShopPath("/tritonis-shop/suivi")
  const accountHref = await tritonisShopPath("/tritonis-shop/compte")
  const reportHref = await tritonisShopPath("/tritonis-shop/signaler")
  const wa = buildWhatsAppUrl(TRADING_WHATSAPP, "Bonjour Tritonis Shop, j’ai une question sur une commande.")

  const perks = [
    { icon: Truck, title: "Livraison", text: "Canada dès 14,99 $ (offerte à 150 $) — international avec suivi." },
    { icon: CreditCard, title: "Paiement sécurisé", text: "Les instructions vous sont envoyées après confirmation de commande." },
    { icon: MessageCircle, title: "Support", text: "Compte client, suivi de colis, ou WhatsApp pour une question." },
  ]

  return (
    <main>
      <TritonisShopPageHero
        eyebrow="Contact"
        title="Une question ? On vous répond"
        lead="Question produit, commande ou colis — une équipe, une réponse claire."
      />

      <section className="ts-section !pt-10">
        <div className="ts-container">
          <div className="grid gap-6 lg:grid-cols-3">
            {perks.map((item) => (
              <div key={item.title} className="ts-card p-6">
                <item.icon className="h-8 w-8 text-[var(--ts-brand)]" />
                <h2 className="mt-4 font-serif text-lg font-semibold">{item.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ts-ink-soft)]">{item.text}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <div className="ts-card space-y-6 p-8">
              <h2 className="font-serif text-xl font-semibold">Coordonnées</h2>
              {TRADING_PHONE_TEL ? (
                <p className="flex items-start gap-3 text-sm">
                  <Phone className="mt-0.5 h-5 w-5 text-[var(--ts-brand)]" />
                  <a href={`tel:${TRADING_PHONE_TEL}`} className="font-medium hover:text-[var(--ts-brand)]">
                    {TRADING_PHONE_DISPLAY}
                  </a>
                </p>
              ) : null}
              <p className="flex items-start gap-3 text-sm">
                <Mail className="mt-0.5 h-5 w-5 text-[var(--ts-brand)]" />
                <a href={`mailto:${TRADING_EMAIL}`} className="font-medium hover:text-[var(--ts-brand)] break-all">
                  {TRADING_EMAIL}
                </a>
              </p>
              <p className="flex items-start gap-3 text-sm text-[var(--ts-ink-soft)]">
                <MapPin className="mt-0.5 h-5 w-5 text-[var(--ts-brand)]" />
                {TRADING_ADDRESS}
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link href={accountHref} className="ts-btn-outline !h-10 text-sm">Mon compte</Link>
                <Link href={trackHref} className="ts-btn-outline !h-10 text-sm">Suivi de colis</Link>
                <Link href={reportHref} className="ts-btn-outline !h-10 text-sm">Signaler un problème</Link>
              </div>
            </div>

            <div className="ts-promo-panel flex flex-col items-center justify-center gap-5 p-8 text-center">
              <MessageCircle className="h-12 w-12 text-white/90" />
              <p className="text-lg font-medium text-white/90">
                Préférez WhatsApp pour une question rapide sur une commande.
              </p>
              <a href={wa} target="_blank" rel="noopener noreferrer" className="ts-btn-accent">
                Ouvrir WhatsApp
                <ArrowRight className="h-4 w-4" />
              </a>
              <Link href={catalogHref} className="text-sm font-semibold text-white/80 hover:text-white hover:underline">
                Parcourir la boutique →
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
