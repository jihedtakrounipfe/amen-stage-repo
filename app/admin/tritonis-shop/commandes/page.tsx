import Link from "next/link"
import { ClipboardList } from "lucide-react"
import { listTritonisShopAdminOrders } from "@/app/actions/tritonis-shop-orders-admin"
import { ORDER_STATUS_LABEL, PAYMENT_LABEL } from "@/lib/tritonis-shop-commerce"
import { formatTritonisShopPrice } from "@/lib/tritonis-shop-catalog"

export const dynamic = "force-dynamic"

export default async function TritonisShopOrdersAdminPage() {
  const orders = await listTritonisShopAdminOrders()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Commandes</h1>
        <p className="mt-2 text-sm text-slate-500">{orders.length} commande(s) récente(s).</p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500 dark:bg-slate-800">
            <tr>
              <th className="px-4 py-3">N°</th>
              <th className="px-4 py-3">Client</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Paiement</th>
              <th className="px-4 py-3">Statut</th>
              <th className="px-4 py-3">Suivi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {orders.map((order) => (
              <tr key={order.id}>
                <td className="px-4 py-3 font-medium">
                  <Link href={`/admin/tritonis-shop/commandes/${order.id}`} className="hover:text-[#f05a28]">
                    {order.number}
                  </Link>
                </td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                  {order.fullName}
                  <br />
                  <span className="text-xs">{order.email}</span>
                </td>
                <td className="px-4 py-3">{formatTritonisShopPrice(order.total, order.currency, "fr")}</td>
                <td className="px-4 py-3 text-slate-600">
                  {PAYMENT_LABEL[order.paymentMethod]}
                  <br />
                  <span className="text-xs">{order.paymentStatus === "PAID" ? "Payée" : "Impayée"}</span>
                </td>
                <td className="px-4 py-3">{ORDER_STATUS_LABEL[order.status]}</td>
                <td className="px-4 py-3 font-mono text-xs">{order.shipment?.trackingNumber || "—"}</td>
              </tr>
            ))}
            {!orders.length ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  <ClipboardList className="mx-auto mb-2 h-8 w-8 opacity-40" />
                  Aucune commande pour le moment.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  )
}
