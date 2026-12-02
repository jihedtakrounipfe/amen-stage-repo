import Link from "next/link"
import { notFound } from "next/navigation"
import { getTritonisShopAdminOrder } from "@/app/actions/tritonis-shop-orders-admin"
import { TritonisShopOrderStatusForm } from "../../_components/TritonisShopOrderStatusForm"
import { ORDER_STATUS_LABEL, PAYMENT_LABEL } from "@/lib/tritonis-shop-commerce"
import { formatTritonisShopPrice } from "@/lib/tritonis-shop-catalog"

export const dynamic = "force-dynamic"

export default async function TritonisShopAdminOrderPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const order = await getTritonisShopAdminOrder(id)
  if (!order) notFound()

  return (
    <div className="space-y-6">
      <Link href="/admin/tritonis-shop/commandes" className="text-sm text-[#f05a28] hover:underline">
        ← Commandes
      </Link>
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">{order.number}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {ORDER_STATUS_LABEL[order.status]} · {PAYMENT_LABEL[order.paymentMethod]} ·{" "}
          {order.paymentStatus === "PAID" ? "Payée" : "Impayée"}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-semibold">Articles</h2>
          <ul className="mt-4 space-y-2 text-sm">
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
          {order.notes ? <p className="mt-4 text-sm text-slate-500">Notes : {order.notes}</p> : null}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-semibold">Livraison</h2>
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
            {order.shippingName}
            <br />
            {order.shippingLine1}
            {order.shippingLine2 ? `, ${order.shippingLine2}` : ""}
            <br />
            {order.shippingCity} {order.shippingPostal}
            <br />
            {order.shippingCountry}
            <br />
            {order.shippingPhone}
            <br />
            {order.email}
          </p>
          {order.shipment ? (
            <p className="mt-4 font-mono text-sm">Suivi {order.shipment.trackingNumber}</p>
          ) : null}
        </div>
      </div>

      <TritonisShopOrderStatusForm orderId={order.id} current={order.status} />

      {order.shipment?.events.length ? (
        <ol className="space-y-3 border-l-2 border-slate-200 pl-4 dark:border-slate-700">
          {order.shipment.events.map((event) => (
            <li key={event.id}>
              <p className="text-sm font-medium">{ORDER_STATUS_LABEL[event.status]}</p>
              <p className="text-sm text-slate-500">{event.message}</p>
              <p className="text-xs text-slate-400">{new Date(event.createdAt).toLocaleString("fr-CA")}</p>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  )
}
