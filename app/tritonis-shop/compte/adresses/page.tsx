import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { TritonisShopAccountNav } from "@/components/tritonis-shop/account-nav"
import { TritonisShopAddressBook } from "@/components/tritonis-shop/address-book"
import { getShopCustomer } from "@/lib/tritonis-shop-customer"
import { tritonisShopPath } from "@/lib/tritonis-shop-path"

export const dynamic = "force-dynamic"

export default async function TritonisShopAddressesPage() {
  const customer = await getShopCustomer()
  const loginHref = await tritonisShopPath("/tritonis-shop/compte/connexion")
  const addressesHref = await tritonisShopPath("/tritonis-shop/compte/adresses")
  if (!customer) redirect(`${loginHref}?next=${encodeURIComponent(addressesHref)}`)

  const addresses = await prisma.tritonisShopAddress.findMany({
    where: { customerId: customer.id },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  })

  return (
    <main className="ts-section">
      <div className="ts-container">
        <p className="ts-eyebrow">Espace client</p>
        <h1 className="ts-heading-sm mt-2">Adresses de livraison</h1>
        <div className="mt-6">
          <TritonisShopAccountNav
            accountHref={await tritonisShopPath("/tritonis-shop/compte")}
            ordersHref={await tritonisShopPath("/tritonis-shop/compte/commandes")}
            addressesHref={addressesHref}
            wishlistHref={await tritonisShopPath("/tritonis-shop/compte/favoris")}
            active="addresses"
          />
        </div>
        <div className="mt-8">
          <TritonisShopAddressBook addresses={addresses} />
        </div>
      </div>
    </main>
  )
}
