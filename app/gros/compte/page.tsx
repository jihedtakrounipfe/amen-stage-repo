import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { GrosProfileForm } from "@/components/gros/profile-form"
import { listMyAmenShopRequests, countUnreadAmenShopNotifications } from "@/app/actions/amen-shop-customer"
import { getAmenShopCustomer } from "@/lib/amen-shop-customer"
import { grosPath } from "@/lib/gros-path"
import { REQUEST_STATUS_LABELS } from "@/lib/amen-shop-notifications"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Mon compte",
  robots: { index: false, follow: false },
}

function orderTypeLabel(metadata: unknown) {
  if (!metadata || typeof metadata !== "object") return "Demande"
  const orderType = (metadata as { orderType?: string }).orderType
  return orderType === "retail" ? "Commande détail" : "Demande gros"
}

export default async function GrosAccountPage() {
  const customer = await getAmenShopCustomer()
  const loginHref = await grosPath("/gros/compte/connexion")
  const accountHref = await grosPath("/gros/compte")
  if (!customer) {
    redirect(`${loginHref}?next=${encodeURIComponent(accountHref)}`)
  }

  const homeHref = await grosPath("/gros")
  const panierHref = await grosPath("/gros/panier")
  const demandeHref = await grosPath("/gros/demande")
  const demandesHref = await grosPath("/gros/compte/demandes")
  const notifsHref = await grosPath("/gros/compte/notifications")

  const [requests, unread] = await Promise.all([
    listMyAmenShopRequests(),
    countUnreadAmenShopNotifications(),
  ])
  const recent = requests.slice(0, 3)

  return (
    <main>
      <section className="shop-section !pt-10 md:!pt-12">
        <div className="shop-container">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[color:var(--brand)]">
            Espace client
          </p>
          <h1 className="shop-heading mt-2">Bonjour, {customer.name}</h1>
          <p className="shop-lead mt-3 max-w-2xl">
            Suivez vos demandes, vos commandes et les réponses de l’équipe Amen Shop.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={demandesHref} className="shop-btn-accent">
              Mes demandes ({requests.length})
            </Link>
            <Link href={notifsHref} className="shop-btn">
              Notifications{unread > 0 ? ` (${unread})` : ""}
            </Link>
            <Link href={panierHref} className="shop-btn">
              Panier
            </Link>
            <Link href={demandeHref} className="shop-btn">
              Nouvelle demande gros
            </Link>
          </div>

          <div className="mt-10 grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="shop-account-card">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-[color:var(--ink)]">Dernières demandes</h2>
                <Link href={demandesHref} className="text-sm font-semibold text-[color:var(--brand)]">
                  Tout voir
                </Link>
              </div>
              {recent.length ? (
                <ul className="mt-5 divide-y divide-[color:var(--line)]">
                  {recent.map((row) => (
                    <li key={row.id} className="py-3">
                      <p className="font-medium text-[color:var(--ink)]">{orderTypeLabel(row.metadata)}</p>
                      <p className="mt-1 text-sm text-[color:var(--muted)]">
                        {REQUEST_STATUS_LABELS[row.status] || row.status}
                        {" · "}
                        {row.createdAt.toLocaleDateString("fr-FR")}
                        {row.adminReply ? " · Réponse reçue" : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-[color:var(--muted)]">
                  Aucune demande pour l’instant.{" "}
                  <Link href={demandeHref} className="font-semibold text-[color:var(--brand)]">
                    Faire une demande
                  </Link>
                </p>
              )}
            </div>

            <GrosProfileForm
              name={customer.name}
              email={customer.email}
              phone={customer.phone}
              homeHref={homeHref}
            />
          </div>
        </div>
      </section>
    </main>
  )
}
