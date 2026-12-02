import Link from "next/link"
import { listAmenShopRequests } from "@/app/actions/amen-shop-request"
import { ShopRequestStatusSelect } from "../../_components/ShopRequestStatusSelect"
import { ShopRequestReplyForm } from "../../_components/ShopRequestReplyForm"

export const dynamic = "force-dynamic"

type OrderMeta = {
  product?: string | null
  productId?: string | null
  productIds?: string[] | null
  productItems?: { productId: string; quantity: number; name: string }[] | null
  quantity?: string | null
  paymentMethod?: string | null
  orderType?: string | null
}

function readMeta(value: unknown): OrderMeta {
  if (!value || typeof value !== "object") return {}
  return value as OrderMeta
}

export default async function AdminShopRetailOrdersPage() {
  const orders = await listAmenShopRequests("retail")

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400">Vente au détail</p>
        <h1 className="mt-2 text-3xl text-[#020d1e]">Commandes panier</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-500">
          Commandes envoyées depuis le panier (paiement à la livraison). Les devis gros sont dans l’espace gros.
        </p>
      </div>

      <div className="divide-y border border-slate-200 bg-white">
        {orders.length ? (
          orders.map((row) => {
            const meta = readMeta(row.metadata)
            const facts = [
              meta.productId && `Réf. : ${meta.productId}`,
              meta.productIds?.length ? `IDs : ${meta.productIds.join(", ")}` : null,
              meta.quantity && `Quantité : ${meta.quantity}`,
              row.country && `Ville : ${row.country}`,
              meta.paymentMethod === "cash_on_delivery" && "Paiement à la livraison",
              row.amenShopCustomerId && "Compte client lié",
            ].filter(Boolean) as string[]

            return (
              <div key={row.id} className="px-5 py-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-[#020d1e]">{meta.product || row.name}</p>
                    <p className="mt-1 text-sm text-slate-600">{row.name}</p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <p className="text-xs text-slate-400">{row.createdAt.toLocaleString("fr-FR")}</p>
                    <ShopRequestStatusSelect id={row.id} status={row.status} />
                  </div>
                </div>

                {facts.length ? (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {facts.map((fact) => (
                      <li key={fact} className="border border-slate-200 px-2.5 py-1 text-xs text-slate-600">
                        {fact}
                      </li>
                    ))}
                  </ul>
                ) : null}

                {row.message ? (
                  <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-600">{row.message}</p>
                ) : null}

                {row.adminReply ? (
                  <div className="mt-3 rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-sm text-slate-700">
                    <p className="text-xs font-semibold uppercase tracking-wide text-orange-700">
                      Réponse envoyée
                      {row.repliedAt ? ` · ${row.repliedAt.toLocaleString("fr-FR")}` : ""}
                    </p>
                    <p className="mt-1 whitespace-pre-line">{row.adminReply}</p>
                  </div>
                ) : null}

                <ShopRequestReplyForm id={row.id} existingReply={row.adminReply} />

                <p className="mt-3 text-xs text-slate-400">
                  <a href={`mailto:${row.email}`} className="underline">
                    {row.email}
                  </a>
                  {row.phone ? ` · ${row.phone}` : ""}
                </p>
              </div>
            )
          })
        ) : (
          <p className="p-8 text-sm text-slate-500">Aucune commande panier pour le moment.</p>
        )}
      </div>

      <p className="text-xs text-slate-400">
        Site public :{" "}
        <Link href="/shop/detail" className="underline">
          Produits détail
        </Link>
      </p>
    </div>
  )
}
