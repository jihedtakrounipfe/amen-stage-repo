import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { TritonisShopLogo } from "@/components/tritonis-shop/logo"
import { TritonisShopPageHero } from "@/components/tritonis-shop/page-hero"
import { TRITONIS_SHOP_NAME } from "@/lib/tritonis-shop"
import { tritonisShopPath } from "@/lib/tritonis-shop-path"

export const metadata: Metadata = {
  title: "À propos",
  description: `Découvrez ${TRITONIS_SHOP_NAME} — boutique en ligne pour commander simplement, chez vous.`,
  alternates: { canonical: "/about" },
}

export default async function TritonisShopAboutPage() {
  const catalogHref = await tritonisShopPath("/tritonis-shop/produits")
  const contactHref = await tritonisShopPath("/tritonis-shop/contact")

  return (
    <main>
      <TritonisShopPageHero
        eyebrow="Notre histoire"
        title={`À propos de ${TRITONIS_SHOP_NAME}`}
        lead="Une boutique en ligne pour commander simplement, chez vous."
      />
      <section className="ts-section !pt-10">
        <div className="ts-container max-w-3xl">
          <div className="flex flex-col items-center text-center md:flex-row md:items-start md:gap-10 md:text-left">
            <TritonisShopLogo variant="hero" className="shrink-0" />
            <div>
              <p className="text-lg leading-relaxed text-[var(--ts-ink-soft)]">
                {TRITONIS_SHOP_NAME} est la boutique en ligne de Tritonis Global Trading Inc. Électronique, maison,
                lifestyle — ajoutez au panier et commandez en quelques clics.
              </p>
              <p className="mt-4 text-base leading-relaxed text-[var(--ts-ink-soft)]">
                Compte client, livraison et suivi de colis. Pour l’automobile, rendez-vous sur{" "}
                <a
                  href="https://www.tritonismotors.com"
                  className="font-medium text-[var(--ts-brand)] hover:underline"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  www.tritonismotors.com
                </a>
                .
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={catalogHref} className="ts-btn-accent">
                  Voir la boutique
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href={contactHref} className="ts-btn-outline">Nous contacter</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
