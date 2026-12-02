import Link from "next/link"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { TritonisShopAccountNav } from "@/components/tritonis-shop/account-nav"
import { getShopCustomer } from "@/lib/tritonis-shop-customer"
import { ORDER_STATUS_LABEL, PAYMENT_LABEL } from "@/lib/tritonis-shop-commerce"
import { formatTritonisShopPrice } from "@/lib/tritonis-shop-catalog"
import { tritonisShopPath } from "@/lib/tritonis-shop-path"

export const dynamic = "force-dynamic"

export default async function TritonisShopOrdersPage() {
  const customer = await getShopCustomer()
  const loginHref = await tritonisShopPath("/tritonis-shop/compte/connexion")
  const ordersHref = await tritonisShopPath("/tritonis-shop/compte/commandes")
  if (!customer) redirect(`${loginHref}?next=${encodeURIComponent(ordersHref)}`)

  const orders = await prisma.tritonisShopOrder.findMany({
    where: { customerId: customer.id },
    orderBy: { createdAt: "desc" },
    include: { shipment: true, items: true },
  })

  const accountHref = await tritonisShopPath("/tritonis-shop/compte")
  const addressesHref = await tritonisShopPath("/tritonis-shop/compte/adresses")
  const wishlistHref = await tritonisShopPath("/tritonis-shop/compte/favoris")
  const catalogHref = await tritonisShopPath("/tritonis-shop/produits")

  return (
    <main className="ts-section">
      <div className="ts-container">
        <p className="ts-eyebrow">Espace client</p>
        <h1 className="ts-heading-sm mt-2">Mes commandes</h1>
        <div className="mt-6">
          <TritonisShopAccountNav
            accountHref={accountHref}
            ordersHref={ordersHref}
            addressesHref={addressesHref}
            wishlistHref={wishlistHref}
            active="orders"
          />
        </div>
        <ul className="mt-8 space-y-4">
          {orders.map((order) => (
            <li key={order.id} className="ts-store-card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{order.number}</p>
                  <p className="text-sm text-[var(--ts-muted)]">
                    {new Date(order.createdAt).toLocaleDateString("fr-CA")} · {ORDER_STATUS_LABEL[order.status]} ·{" "}
                    {PAYMENT_LABEL[order.paymentMethod]}
                  </p>
                </div>
                <p className="font-semibold">{formatTritonisShopPrice(order.total, order.currency, "fr")}</p>
              </div>
              <p className="mt-2 text-sm text-[var(--ts-ink-soft)]">
                {order.items.map((item) => `${item.name} × ${item.quantity}`).join(" · ")}
              </p>
              <div className="mt-4 flex flex-wrap gap-3 text-sm">
                <Link href={`${ordersHref}/${order.id}`} className="font-semibold text-[var(--ts-brand)]">
                  Détail
                </Link>
                {order.shipment ? (
                  <span className="text-[var(--ts-muted)]">Suivi {order.shipment.trackingNumber}</span>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
        {!orders.length ? (
          <p className="mt-8 text-sm text-[var(--ts-muted)]">
            Aucune commande.{" "}
            <Link href={catalogHref} className="font-semibold text-[var(--ts-brand)]">
              Découvrir la boutique
            </Link>
          </p>
        ) : null}
      </div>
    </main>
  )
}
