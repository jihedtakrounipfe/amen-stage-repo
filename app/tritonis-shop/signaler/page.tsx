import { TritonisShopPageHero } from "@/components/tritonis-shop/page-hero"
import { TritonisShopReportForm } from "@/components/tritonis-shop/report-form"
import { getShopCustomer } from "@/lib/tritonis-shop-customer"

export const dynamic = "force-dynamic"

export default async function TritonisShopReportPage() {
  const customer = await getShopCustomer()

  return (
    <main>
      <TritonisShopPageHero
        eyebrow="Support"
        title="Signaler un problème"
        lead="Commande, livraison, produit ou affichage — décrivez le souci, on s’en occupe."
      />
      <section className="ts-section !pt-10">
        <div className="ts-container max-w-2xl">
          <div className="ts-store-card p-6 md:p-8">
            <TritonisShopReportForm
              defaultName={customer?.name || ""}
              defaultEmail={customer?.email || ""}
              defaultPhone={customer?.phone || ""}
            />
          </div>
        </div>
      </section>
    </main>
  )
}
