import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { getShopCart } from "@/app/actions/tritonis-shop-store"
import { getShopCustomer } from "@/lib/tritonis-shop-customer"
import { TritonisShopCheckoutForm } from "@/components/tritonis-shop/checkout-form"
import { tritonisShopPath } from "@/lib/tritonis-shop-path"

export const dynamic = "force-dynamic"

export default async function TritonisShopCheckoutPage() {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const cart = await getShopCart(locale)
  const panierHref = await tritonisShopPath("/tritonis-shop/panier")
  if (!cart.items.length) redirect(panierHref)

  const customer = await getShopCustomer()
  if (!customer) {
    const loginHref = await tritonisShopPath("/tritonis-shop/compte/connexion")
    const checkoutHref = await tritonisShopPath("/tritonis-shop/checkout")
    redirect(`${loginHref}?next=${encodeURIComponent(checkoutHref)}`)
  }

  const addresses = await prisma.tritonisShopAddress.findMany({
    where: { customerId: customer.id },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  })
  const confirmationBase = await tritonisShopPath("/tritonis-shop/commande")

  return (
    <main className="ts-section">
      <div className="ts-container">
        <p className="ts-eyebrow">Commande</p>
        <h1 className="ts-heading-sm mt-2">Finaliser l’achat</h1>
        <p className="mt-3 max-w-xl text-sm text-[var(--ts-muted)]">
          Paiement sécurisé. Un numéro de suivi est créé dès la confirmation.
        </p>
        <div className="mt-8">
          <TritonisShopCheckoutForm
            locale={locale}
            customer={customer}
            addresses={addresses}
            items={cart.items}
            confirmationBase={confirmationBase}
          />
        </div>
      </div>
    </main>
  )
}
