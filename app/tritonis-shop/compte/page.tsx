import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { TritonisShopAccountNav } from "@/components/tritonis-shop/account-nav"
import { TritonisShopProfileForm } from "@/components/tritonis-shop/profile-form"
import { getShopCustomer } from "@/lib/tritonis-shop-customer"
import { tritonisShopPath } from "@/lib/tritonis-shop-path"

export const dynamic = "force-dynamic"

export default async function TritonisShopAccountPage() {
  const customer = await getShopCustomer()
  const loginHref = await tritonisShopPath("/tritonis-shop/compte/connexion")
  if (!customer) redirect(`${loginHref}?next=${encodeURIComponent(await tritonisShopPath("/tritonis-shop/compte"))}`)

  const [ordersCount, wishlistCount] = await Promise.all([
    prisma.tritonisShopOrder.count({ where: { customerId: customer.id } }),
    prisma.tritonisShopWishlistItem.count({ where: { customerId: customer.id } }),
  ])

  const accountHref = await tritonisShopPath("/tritonis-shop/compte")
  const ordersHref = await tritonisShopPath("/tritonis-shop/compte/commandes")
  const addressesHref = await tritonisShopPath("/tritonis-shop/compte/adresses")
  const wishlistHref = await tritonisShopPath("/tritonis-shop/compte/favoris")
  const homeHref = await tritonisShopPath("/tritonis-shop")

  return (
    <main className="ts-section">
      <div className="ts-container">
        <p className="ts-eyebrow">Espace client</p>
        <h1 className="ts-heading-sm mt-2">Bonjour, {customer.name}</h1>
        <p className="mt-3 text-sm text-[var(--ts-muted)]">
          {ordersCount} commande(s) · {wishlistCount} favori(s)
        </p>
        <div className="mt-6">
          <TritonisShopAccountNav
            accountHref={accountHref}
            ordersHref={ordersHref}
            addressesHref={addressesHref}
            wishlistHref={wishlistHref}
            active="profile"
          />
        </div>
        <div className="mt-8">
          <TritonisShopProfileForm
            name={customer.name}
            email={customer.email}
            phone={customer.phone}
            homeHref={homeHref}
          />
        </div>
      </div>
    </main>
  )
}
