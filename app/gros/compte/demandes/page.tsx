import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { listMyAmenShopRequests } from "@/app/actions/amen-shop-customer"
import { getAmenShopCustomerSession } from "@/lib/amen-shop-customer"
import { grosPath } from "@/lib/gros-path"
import { REQUEST_STATUS_LABELS } from "@/lib/amen-shop-notifications"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Mes demandes",
  robots: { index: false, follow: false },
}

type Meta = {
  product?: string | null
  productId?: string | null
  quantity?: string | null
  orderType?: string | null
  company?: string | null
}

function readMeta(value: unknown): Meta {
  if (!value || typeof value !== "object") return {}
  return value as Meta
}

export default async function GrosAccountRequestsPage() {
  const session = await getAmenShopCustomerSession()
  const loginHref = await grosPath("/gros/compte/connexion")
  const pageHref = await grosPath("/gros/compte/demandes")
  if (!session) redirect(`${loginHref}?next=${encodeURIComponent(pageHref)}`)

  const accountHref = await grosPath("/gros/compte")
  const requests = await listMyAmenShopRequests()

  return (
    <main>
      <section className="shop-section !pt-10 md:!pt-12">
        <div className="shop-container max-w-3xl">
          <Link href={accountHref} className="text-sm font-semibold text-[color:var(--brand)]">
            ← Mon compte
          </Link>
          <h1 className="shop-heading mt-3">Mes demandes & commandes</h1>
          <p className="shop-lead mt-3">
            Demandes en gros et commandes panier liées à votre compte.
          </p>

          <div className="mt-8 space-y-4">
            {requests.length ? (
              requests.map((row) => {
                const meta = readMeta(row.metadata)
                const kind = meta.orderType === "retail" ? "Commande détail" : "Demande gros"
                return (
                  <article key={row.id} className="shop-account-card">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wide text-[color:var(--brand)]">
                          {kind}
                        </p>
                        <h2 className="mt-1 text-base font-semibold text-[color:var(--ink)]">
                          {meta.product || meta.productId || "Demande Amen Shop"}
                        </h2>
                      </div>
                      <span className="rounded-full border border-[color:var(--line)] px-2.5 py-1 text-xs font-semibold text-[color:var(--ink-soft)]">
                        {REQUEST_STATUS_LABELS[row.status] || row.status}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-[color:var(--muted)]">
                      {row.createdAt.toLocaleString("fr-FR")}
                      {meta.quantity ? ` · Qté ${meta.quantity}` : ""}
                    </p>
                    {row.message ? (
                      <p className="mt-3 whitespace-pre-line text-sm leading-6 text-[color:var(--ink-soft)]">
                        {row.message}
                      </p>
                    ) : null}
                    {row.adminReply ? (
                      <div className="mt-4 rounded-xl border border-[color:var(--brand)]/25 bg-[color:var(--brand)]/8 px-4 py-3">
                        <p className="text-xs font-bold uppercase tracking-wide text-[color:var(--brand)]">
                          Réponse Amen Shop
                          {row.repliedAt ? ` · ${row.repliedAt.toLocaleString("fr-FR")}` : ""}
                        </p>
                        <p className="mt-1 whitespace-pre-line text-sm leading-6 text-[color:var(--ink)]">
                          {row.adminReply}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-3 text-sm text-[color:var(--muted)]">
                        En attente d’une réponse de l’équipe.
                      </p>
                    )}
                  </article>
                )
              })
            ) : (
              <p className="text-sm text-[color:var(--muted)]">Aucune demande enregistrée.</p>
            )}
          </div>
        </div>
      </section>
    </main>
  )
}
