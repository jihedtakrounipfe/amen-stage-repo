import type { Metadata } from "next"
import { cookies } from "next/headers"
import { TritonisShopCartView } from "@/components/tritonis-shop/cart-view"
import { getShopCart } from "@/app/actions/tritonis-shop-store"
import { getCustomerSession } from "@/lib/tritonis-shop-customer"
import { tritonisShopPath } from "@/lib/tritonis-shop-path"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Panier",
  robots: { index: false, follow: false },
}

export default async function TritonisShopCartPage() {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const [cart, session] = await Promise.all([getShopCart(locale), getCustomerSession()])
  const checkoutHref = await tritonisShopPath("/tritonis-shop/checkout")
  const catalogHref = await tritonisShopPath("/tritonis-shop/produits")
  const productBaseHref = await tritonisShopPath("/tritonis-shop/produits")
  const loginHref = await tritonisShopPath("/tritonis-shop/compte/connexion")

  return (
    <main className="ts-section">
      <div className="ts-container">
        <p className="ts-eyebrow">Panier</p>
        <h1 className="ts-heading-sm mt-2">Votre panier</h1>
        <p className="mt-3 max-w-xl text-sm text-[var(--ts-muted)]">
          Livraison offerte dès 150 $ CAD au Canada.
        </p>
        <div className="mt-8">
          <TritonisShopCartView
            items={cart.items}
            locale={locale}
            checkoutHref={checkoutHref}
            catalogHref={catalogHref}
            productBaseHref={productBaseHref}
            loginHref={loginHref}
            loggedIn={Boolean(session)}
          />
        </div>
      </div>
    </main>
  )
}
