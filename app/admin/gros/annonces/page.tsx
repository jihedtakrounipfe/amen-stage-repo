import { requirePermission } from "@/lib/rbac"
import {
  ensureLiveShopAnnouncements,
  listAdminShopAnnouncements,
  listAdminShopProducts,
} from "@/app/actions/amen-shop-admin"
import { AdminPageHeader, AdminPanel } from "../_components/admin-shop-ui"
import { ShopAnnounceForm, announcementToFormValues } from "../_components/ShopAnnounceForm"
import { announceHtmlPlain, extractAdTitle } from "@/lib/amen-shop-announce"
import { shopJsonFr } from "../_components/shop-admin-utils"

export const dynamic = "force-dynamic"

export default async function AdminShopAnnouncementsPage() {
  await requirePermission("amen:gros:read")
  let announcements = await listAdminShopAnnouncements()
  if (!announcements.length) {
    try {
      await ensureLiveShopAnnouncements()
      announcements = await listAdminShopAnnouncements()
    } catch {
      announcements = []
    }
  }

  const products = await listAdminShopProducts()
  const productOptions = products
    .filter((product) => product?.id)
    .map((product) => ({
      id: product.id,
      label: `${shopJsonFr(product.name)} (${product.channel === "wholesale" ? "gros" : "détail"})`,
    }))

  const slides = announcements.filter((row) => row.slot === "slide")
  const tiles = announcements.filter((row) => row.slot === "tile")

  return (
    <div className="space-y-8">
      <AdminPageHeader
        section="Amen Shop · accueil"
        title="Annonces accueil"
        description="Chaque publicité de l’accueil (bandeau ou tuile) s’édite en HTML : texte, image, bouton et mise en page."
        action={
          <a
            href="/shop"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-[#020d1e] hover:border-[#fd5300]/40"
          >
            Voir l’accueil
          </a>
        }
      />

      <p className="rounded-xl border border-[#fd5300]/20 bg-[#fd5300]/5 px-4 py-3 text-sm text-slate-600">
        Menu gauche : <strong>Annonces</strong>. Éditez toute la publicité dans le champ HTML, puis cliquez sur Enregistrer.
      </p>

      <AnnounceGroup
        title="Grand bandeau (carrousel)"
        hint="Les grandes slides à gauche de l’accueil."
        rows={slides}
        products={productOptions}
        empty="Aucun bandeau enregistré."
      />
      <AnnounceGroup
        title="Tuiles latérales"
        hint="Les deux encarts à droite (promo, rendez-vous…)."
        rows={tiles}
        products={productOptions}
        empty="Aucune tuile enregistrée."
      />

      <AdminPanel title="Ajouter une annonce">
        <div className="p-5">
          <p className="mb-4 text-sm text-slate-500">
            Nouveau bandeau ou nouvelle tuile, en plus de celles déjà en ligne.
          </p>
          <ShopAnnounceForm products={productOptions} />
        </div>
      </AdminPanel>
    </div>
  )
}

function AnnounceGroup({
  title,
  hint,
  empty,
  rows,
  products,
}: {
  title: string
  hint: string
  empty: string
  rows: Awaited<ReturnType<typeof listAdminShopAnnouncements>>
  products: Array<{ id: string; label: string }>
}) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-[#020d1e]">{title}</h2>
        <p className="mt-1 text-sm text-slate-500">{hint}</p>
      </div>
      {!rows.length ? <p className="text-sm text-slate-500">{empty}</p> : null}
      {rows
        .filter((row) => row?.id)
        .map((row) => (
          <AdminPanel
            key={row.id}
            title={`${extractAdTitle(shopJsonFr(row.line)) || announceHtmlPlain(shopJsonFr(row.title)) || "Annonce"}${row.isActive ? "" : " · masquée"}`}
          >
            <div className="p-5">
              <ShopAnnounceForm announcement={announcementToFormValues(row)} products={products} />
            </div>
          </AdminPanel>
        ))}
    </div>
  )
}
