import type { Metadata } from "next"
import { cookies } from "next/headers"
import { getTranslations } from "next-intl/server"
import { ShopCartView } from "@/components/gros/cart-view"
import { getAmenShopCustomer } from "@/lib/amen-shop-customer"

export const dynamic = "force-dynamic"

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "gros.cart" })
  return { title: t("metaTitle"), description: t("metaDescription"), robots: { index: false, follow: false } }
}

export default async function ShopCartPage() {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "gros" })
  const customer = await getAmenShopCustomer()

  return (
    <main>
      <section className="shop-section !pt-10 md:!pt-12">
        <div className="shop-container">
          <h1 className="shop-heading">{t("cart.title")}</h1>
          <p className="shop-lead mt-3 max-w-2xl">{t("cart.lead")}</p>
          <div className="mt-8">
            <ShopCartView
              locale={locale}
              currencyLabel={t("common.currency")}
              customerDefaults={
                customer
                  ? { name: customer.name, email: customer.email, phone: customer.phone }
                  : undefined
              }
            />
          </div>
        </div>
      </section>
    </main>
  )
}
