import { requirePermission } from "@/lib/rbac"
import {
  ensureLiveTritonisShopAnnouncements,
  listTritonisShopAdminAnnouncements,
  listTritonisShopAdminProducts,
} from "@/app/actions/tritonis-shop-admin"
import { TritonisShopAnnounceForm } from "../_components/TritonisShopAnnounceForm"
import { getTritonisShopSiteUrl } from "@/lib/tritonis-shop"
import { normalizePromoBannerColor, tritonisAnnouncementToFormValues } from "@/lib/tritonis-shop-promo"

export const dynamic = "force-dynamic"

function asFr(value: unknown) {
  if (!value) return ""
  if (typeof value === "string") return value
  if (typeof value === "object" && value !== null && "fr" in value) {
    return String((value as { fr?: string }).fr || "")
  }
  return ""
}

export default async function AdminTritonisShopAnnouncementsPage() {
  await requirePermission("trading:shop:read")
  let announcements = await listTritonisShopAdminAnnouncements()
  try {
    await ensureLiveTritonisShopAnnouncements()
    announcements = await listTritonisShopAdminAnnouncements()
  } catch {
    /* keep current list */
  }

  const products = await listTritonisShopAdminProducts()
  const productOptions = products
    .filter((product) => product?.id)
    .map((product) => ({
      id: product.id,
      label: asFr(product.name) || product.id,
      image: product.imageUrl || undefined,
    }))

  const slides = announcements
    .filter((row) => row.slot === "slide")
    .sort((a, b) => a.sortOrder - b.sortOrder)
  const siteUrl = getTritonisShopSiteUrl()

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400">
            Tritonis Shop · accueil
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">Bandeau publicité</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-500">
            Même design bandeau Tritonis — le texte de gauche s’édite en HTML (gras, liens, etc.).
          </p>
        </div>
        <a
          href={siteUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:border-[#f05a28]/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          Voir l’accueil
        </a>
      </div>

      <p className="rounded-xl border border-[#f05a28]/20 bg-[#f05a28]/5 px-4 py-3 text-sm text-slate-600 dark:text-slate-300">
        L’aperçu en haut de chaque formulaire montre le bandeau en direct. Les changements ne sont en ligne qu’après Enregistrer.
      </p>

      <div className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Slides du bandeau</h2>
        {!slides.length ? <p className="text-sm text-slate-500">Aucune slide.</p> : null}
        {slides.map((row) => (
          <section
            key={row.id}
            className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="border-b border-slate-100 px-5 py-3 text-sm font-semibold text-slate-800 dark:border-slate-800 dark:text-slate-100">
              {asFr(row.title) || "Slide"}
              {row.isActive ? "" : " · masquée"}
              <span
                className="ml-2 inline-block h-3 w-3 rounded-full border border-black/10 align-middle"
                style={{ backgroundColor: normalizePromoBannerColor(row.tone) }}
                title={normalizePromoBannerColor(row.tone)}
              />
              <span className="ml-1 text-xs font-normal text-slate-400">
                {normalizePromoBannerColor(row.tone)}
              </span>
            </div>
            <div className="p-5">
              <TritonisShopAnnounceForm announcement={tritonisAnnouncementToFormValues(row)} products={productOptions} />
            </div>
          </section>
        ))}
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Ajouter une slide</h2>
        <p className="mb-4 mt-1 text-sm text-slate-500">Nouvelle bande dans le carrousel d’accueil.</p>
        <TritonisShopAnnounceForm products={productOptions} />
      </section>
    </div>
  )
}
