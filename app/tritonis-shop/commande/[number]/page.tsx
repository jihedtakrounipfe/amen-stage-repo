import Link from "next/link"
import { notFound } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { getCustomerSession } from "@/lib/tritonis-shop-customer"
import { ORDER_STATUS_LABEL, PAYMENT_LABEL } from "@/lib/tritonis-shop-commerce"
import { formatTritonisShopPrice } from "@/lib/tritonis-shop-catalog"
import { tritonisShopPath } from "@/lib/tritonis-shop-path"

export const dynamic = "force-dynamic"

export default async function TritonisShopOrderConfirmationPage({
  params,
}: {
  params: Promise<{ number: string }>
}) {
  const { number } = await params
  const session = await getCustomerSession()
  const order = await prisma.tritonisShopOrder.findUnique({
    where: { number },
    include: { items: true, shipment: true },
  })
  if (!order) notFound()
  if (order.customerId && session?.id !== order.customerId) notFound()

  const homeHref = await tritonisShopPath("/tritonis-shop")
  const trackHref = await tritonisShopPath("/tritonis-shop/suivi")
  const accountHref = await tritonisShopPath("/tritonis-shop/compte/commandes")

  return (
    <main className="ts-section">
      <div className="ts-container max-w-2xl">
        <p className="ts-eyebrow">Confirmation</p>
        <h1 className="ts-heading-sm mt-2">Commande {order.number} enregistrée</h1>
        <p className="mt-3 text-sm text-[var(--ts-ink-soft)]">
          Merci {order.fullName}. Statut : {ORDER_STATUS_LABEL[order.status]}. Paiement : {PAYMENT_LABEL[order.paymentMethod]}.
        </p>
        <div className="ts-store-card mt-8">
          <ul className="space-y-2 text-sm">
            {order.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-4">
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
          {order.shipment ? (
            <p className="mt-4 text-sm">
              Numéro de suivi : <strong>{order.shipment.trackingNumber}</strong>
            </p>
          ) : null}
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          {order.shipment ? (
            <Link href={`${trackHref}?code=${order.shipment.trackingNumber}`} className="ts-btn-accent">
              Suivre le colis
            </Link>
          ) : null}
          {session ? (
            <Link href={accountHref} className="ts-btn-outline">
              Mes commandes
            </Link>
          ) : (
            <Link href={homeHref} className="ts-btn-outline">
              Retour à la boutique
            </Link>
          )}
        </div>
      </div>
    </main>
  )
}
