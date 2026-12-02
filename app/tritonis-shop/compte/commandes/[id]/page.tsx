import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { getShopCustomer } from "@/lib/tritonis-shop-customer"
import { ORDER_STATUS_LABEL, PAYMENT_LABEL } from "@/lib/tritonis-shop-commerce"
import { formatTritonisShopPrice } from "@/lib/tritonis-shop-catalog"
import { tritonisShopPath } from "@/lib/tritonis-shop-path"

export const dynamic = "force-dynamic"

export default async function TritonisShopOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const customer = await getShopCustomer()
  const loginHref = await tritonisShopPath("/tritonis-shop/compte/connexion")
  const ordersHref = await tritonisShopPath("/tritonis-shop/compte/commandes")
  if (!customer) redirect(`${loginHref}?next=${encodeURIComponent(`${ordersHref}/${id}`)}`)

  const order = await prisma.tritonisShopOrder.findFirst({
    where: { id, customerId: customer.id },
    include: {
      items: true,
      shipment: { include: { events: { orderBy: { createdAt: "asc" } } } },
    },
  })
  if (!order) notFound()
  const trackHref = await tritonisShopPath("/tritonis-shop/suivi")

  return (
    <main className="ts-section">
      <div className="ts-container max-w-3xl">
        <Link href={ordersHref} className="text-sm text-[var(--ts-muted)] hover:text-[var(--ts-brand)]">
          ← Mes commandes
        </Link>
        <h1 className="ts-heading-sm mt-4">{order.number}</h1>
        <p className="mt-2 text-sm text-[var(--ts-muted)]">
          {ORDER_STATUS_LABEL[order.status]} · {PAYMENT_LABEL[order.paymentMethod]} ·{" "}
          {order.paymentStatus === "PAID" ? "Payée" : "À payer"}
        </p>

        <ul className="mt-8 space-y-3">
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4 text-sm">
              <span>
                {item.name} × {item.quantity}
              </span>
              <span>{formatTritonisShopPrice(item.unitPrice * item.quantity, order.currency, "fr")}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-right font-semibold">
          Total {formatTritonisShopPrice(order.total, order.currency, "fr")}
        </p>

        <div className="ts-store-card mt-8">
          <h2>Livraison</h2>
          <p className="mt-2 text-sm text-[var(--ts-ink-soft)]">
            {order.shippingName}
            <br />
            {order.shippingLine1}
            {order.shippingLine2 ? `, ${order.shippingLine2}` : ""}
            <br />
            {order.shippingCity} {order.shippingPostal}
            <br />
            {order.shippingCountry}
          </p>
          {order.shipment ? (
            <p className="mt-4 text-sm">
              Colis {order.shipment.trackingNumber} · {order.shipment.carrier}{" "}
              <Link href={`${trackHref}?code=${order.shipment.trackingNumber}`} className="font-semibold text-[var(--ts-brand)]">
                Suivre
              </Link>
            </p>
          ) : null}
        </div>

        {order.shipment?.events.length ? (
          <ol className="ts-track-timeline mt-8">
            {order.shipment.events.map((event) => (
              <li key={event.id}>
                <p className="font-medium">{ORDER_STATUS_LABEL[event.status]}</p>
                <p className="text-sm text-[var(--ts-muted)]">{event.message}</p>
                <p className="text-xs text-[var(--ts-muted)]">{new Date(event.createdAt).toLocaleString("fr-CA")}</p>
              </li>
            ))}
          </ol>
        ) : null}
      </div>
    </main>
  )
}
