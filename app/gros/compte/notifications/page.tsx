import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import {
  listMyAmenShopNotifications,
  markAmenShopNotificationsRead,
} from "@/app/actions/amen-shop-customer"
import { getAmenShopCustomerSession } from "@/lib/amen-shop-customer"
import { grosPath } from "@/lib/gros-path"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Notifications",
  robots: { index: false, follow: false },
}

export default async function GrosAccountNotificationsPage() {
  const session = await getAmenShopCustomerSession()
  const loginHref = await grosPath("/gros/compte/connexion")
  const pageHref = await grosPath("/gros/compte/notifications")
  if (!session) redirect(`${loginHref}?next=${encodeURIComponent(pageHref)}`)

  const accountHref = await grosPath("/gros/compte")
  const demandesHref = await grosPath("/gros/compte/demandes")
  const notifications = await listMyAmenShopNotifications()
  await markAmenShopNotificationsRead()

  return (
    <main>
      <section className="shop-section !pt-10 md:!pt-12">
        <div className="shop-container max-w-3xl">
          <Link href={accountHref} className="text-sm font-semibold text-[color:var(--brand)]">
            ← Mon compte
          </Link>
          <h1 className="shop-heading mt-3">Notifications</h1>
          <p className="shop-lead mt-3">
            Réponses et mises à jour de statut sur vos demandes.
          </p>

          <div className="mt-8 space-y-3">
            {notifications.length ? (
              notifications.map((item) => (
                <article
                  key={item.id}
                  className={`shop-account-card ${item.readAt ? "" : "ring-1 ring-[color:var(--brand)]/30"}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="text-sm font-semibold text-[color:var(--ink)]">{item.title}</h2>
                    <time className="text-xs text-[color:var(--muted)]">
                      {item.createdAt.toLocaleString("fr-FR")}
                    </time>
                  </div>
                  {item.body ? (
                    <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[color:var(--ink-soft)]">
                      {item.body}
                    </p>
                  ) : null}
                  {item.requestId ? (
                    <Link
                      href={demandesHref}
                      className="mt-3 inline-block text-sm font-semibold text-[color:var(--brand)]"
                    >
                      Voir mes demandes
                    </Link>
                  ) : null}
                </article>
              ))
            ) : (
              <p className="text-sm text-[color:var(--muted)]">Aucune notification pour le moment.</p>
            )}
          </div>
        </div>
      </section>
    </main>
  )
}
