import Link from "next/link"
import { listAmenShopRequests } from "@/app/actions/amen-shop-request"
import { AdminPageHeader, AdminPanel } from "../_components/admin-shop-ui"
import { ShopRequestStatusSelect } from "../_components/ShopRequestStatusSelect"
import { ShopRequestReplyForm } from "../_components/ShopRequestReplyForm"

export const dynamic = "force-dynamic"

type ShopRequestMeta = {
  company?: string | null
  category?: string | null
  product?: string | null
  productId?: string | null
  quantity?: string | null
  budget?: string | null
  incoterm?: string | null
  deadline?: string | null
}

function readMeta(value: unknown): ShopRequestMeta {
  if (!value || typeof value !== "object") return {}
  return value as ShopRequestMeta
}

export default async function AdminAmenShopRequestsPage() {
  const requests = await listAmenShopRequests("wholesale")

  return (
    <div className="space-y-6">
      <AdminPageHeader
        section="Vente en gros"
        title="Demandes de devis"
        description="Formulaire de demande spécifique (gros / sourcing). Les commandes panier détail sont dans l’espace détail."
      />

      <AdminPanel>
        <div className="divide-y divide-slate-100">
          {requests.length ? (
            requests.map((row) => {
              const meta = readMeta(row.metadata)
              const facts = [
                meta.productId && `Réf. : ${meta.productId}`,
                meta.category && `Famille : ${meta.category}`,
                meta.quantity && `Quantité : ${meta.quantity}`,
                meta.budget && `Budget : ${meta.budget}`,
                row.country && `Destination : ${row.country}`,
                meta.incoterm && `Livraison : ${meta.incoterm}`,
                meta.deadline && `Échéance : ${meta.deadline}`,
                row.amenShopCustomerId && "Compte client lié",
              ].filter(Boolean) as string[]

              return (
                <div key={row.id} className="px-5 py-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-[#020d1e]">
                        {meta.product || meta.productId || "Demande sans produit précisé"}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        {row.name}
                        {meta.company ? ` · ${meta.company}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <p className="text-xs text-slate-400">{row.createdAt.toLocaleString("fr-FR")}</p>
                      <ShopRequestStatusSelect id={row.id} status={row.status} />
                    </div>
                  </div>

                  {facts.length ? (
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {facts.map((fact) => (
                        <li
                          key={fact}
                          className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600"
                        >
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
            <p className="p-8 text-sm text-slate-500">Aucune demande pour le moment.</p>
          )}
        </div>
      </AdminPanel>

      <p className="text-xs text-slate-400">
        Site public :{" "}
        <Link href="/shop" className="underline">
          Amen Shop
        </Link>
      </p>
    </div>
  )
}
