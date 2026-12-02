import {
  deleteShopAnnouncementForm,
  submitShopAnnouncementForm,
} from "@/app/actions/amen-shop-admin"
import {
  SHOP_ANNOUNCE_SLIDE_TONES,
  SHOP_ANNOUNCE_TILE_TONES,
  composeAdHtml,
  composeAnnouncementHtml,
} from "@/lib/amen-shop-announce"
import { AnnounceHtmlFields } from "./AnnounceHtmlFields"

type AnnounceValues = {
  id?: string
  slot?: string
  tone?: string
  href?: string
  productId?: string | null
  imageUrl?: string | null
  htmlFr?: string
  htmlEn?: string
  htmlAr?: string
  sortOrder?: number
  isActive?: boolean
}

export function announcementToFormValues(row: {
  id: string
  slot: string
  tone: string
  href: string
  productId: string | null
  imageUrl: string | null
  kicker: unknown
  title: unknown
  line: unknown
  cta: unknown
  sortOrder: number
  isActive: boolean
}): AnnounceValues {
  return {
    id: row.id,
    slot: row.slot,
    tone: row.tone,
    href: row.href,
    productId: row.productId,
    imageUrl: row.imageUrl,
    htmlFr: composeAnnouncementHtml(row, "fr"),
    htmlEn: composeAnnouncementHtml(row, "en"),
    htmlAr: composeAnnouncementHtml(row, "ar"),
    sortOrder: row.sortOrder,
    isActive: row.isActive,
  }
}

const EMPTY_AD = composeAdHtml({
  slot: "slide",
  kicker: "Accroche",
  title: "Titre de la publicité",
  line: "Texte d’accompagnement",
  cta: "Voir",
})

export function ShopAnnounceForm({
  announcement,
  products,
}: {
  announcement?: AnnounceValues
  products: Array<{ id: string; label: string }>
}) {
  const inputClass = "w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
  const productOptions = Array.isArray(products) ? products.filter((product) => product?.id) : []

  return (
    <form action={submitShopAnnouncementForm} className="space-y-4">
      {announcement?.id ? <input type="hidden" name="id" value={announcement.id} /> : null}

      <div className="grid gap-3 md:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block text-xs text-slate-500">Emplacement</span>
          <select name="slot" defaultValue={announcement?.slot || "slide"} className={inputClass}>
            <option value="slide">Grand bandeau (carrousel)</option>
            <option value="tile">Tuile latérale</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-xs text-slate-500">Style</span>
          <select name="tone" defaultValue={announcement?.tone || "tws"} className={inputClass}>
            <optgroup label="Bandeau">
              {SHOP_ANNOUNCE_SLIDE_TONES.map((tone) => (
                <option key={tone} value={tone}>
                  {tone}
                </option>
              ))}
            </optgroup>
            <optgroup label="Tuile">
              {SHOP_ANNOUNCE_TILE_TONES.map((tone) => (
                <option key={tone} value={tone}>
                  {tone}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-xs text-slate-500">Ordre</span>
          <input name="sortOrder" type="number" defaultValue={announcement?.sortOrder ?? 0} className={inputClass} />
        </label>
        <label className="flex items-end gap-2 pb-2 text-sm">
          <input type="checkbox" name="isActive" defaultChecked={announcement?.isActive !== false} />
          Visible sur l’accueil
        </label>
      </div>

      <AnnounceHtmlFields
        values={{
          htmlFr: announcement?.htmlFr || EMPTY_AD,
          htmlEn: announcement?.htmlEn || "",
          htmlAr: announcement?.htmlAr || "",
        }}
      />

      <div className="grid gap-3 md:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block text-xs text-slate-500">Produit lié (optionnel)</span>
          <select name="productId" defaultValue={announcement?.productId || ""} className={inputClass}>
            <option value="">— Aucun —</option>
            {productOptions.map((product) => (
              <option key={product.id} value={product.id}>
                {product.label}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-xs text-slate-400">
            Sert de lien et d’image par défaut si le HTML n’en a pas.
          </span>
        </label>
        <Field
          name="href"
          label="Lien au clic"
          defaultValue={announcement?.href}
          placeholder="/gros/produits/… ou /gros/contact"
        />
      </div>

      <div className="space-y-2">
        <label className="block text-sm">
          <span className="mb-1 block text-xs text-slate-500">Image à intégrer dans la publicité</span>
          <input type="file" name="image" accept="image/jpeg,image/png,image/webp" className={inputClass} />
        </label>
        {announcement?.imageUrl ? (
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={announcement.imageUrl}
              alt=""
              className="h-16 w-16 rounded-lg border border-slate-200 bg-slate-50 object-contain p-1"
            />
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input type="checkbox" name="clearImage" />
              Retirer l’image
            </label>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="submit" className="rounded-lg bg-[#fd5300] px-4 py-2 text-sm font-medium text-white">
          {announcement?.id ? "Enregistrer" : "Créer l’annonce"}
        </button>
        {announcement?.id ? (
          <button
            type="submit"
            formAction={deleteShopAnnouncementForm}
            className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            Supprimer
          </button>
        ) : null}
      </div>
    </form>
  )
}

function Field({
  name,
  label,
  defaultValue,
  required,
  placeholder,
}: {
  name: string
  label: string
  defaultValue?: string
  required?: boolean
  placeholder?: string
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-xs text-slate-500">{label}</span>
      <input
        name={name}
        required={required}
        defaultValue={defaultValue}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
      />
    </label>
  )
}
