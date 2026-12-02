"use client"

import { useMemo, useState } from "react"
import {
  deleteTritonisShopAnnouncementForm,
  submitTritonisShopAnnouncementForm,
} from "@/app/actions/tritonis-shop-admin"
import {
  composePromoCopyHtml,
  normalizePromoBannerColor,
  TRITONIS_PROMO_TONE_COLORS,
  type TritonisAnnounceFormValues,
} from "@/lib/tritonis-shop-promo"
import { HtmlEditor } from "@/app/admin/gros/_components/HtmlEditor"

const EMPTY_HTML = composePromoCopyHtml("Titre de l’offre", "Sous-titre / texte d’accompagnement")
const PRESETS = Object.values(TRITONIS_PROMO_TONE_COLORS)

type ProductOption = { id: string; label: string; image?: string }

export function TritonisShopAnnounceForm({
  announcement,
  products,
}: {
  announcement?: TritonisAnnounceFormValues
  products: ProductOption[]
}) {
  const inputClass =
    "w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
  const productOptions = useMemo(
    () => (Array.isArray(products) ? products.filter((product) => product?.id) : []),
    [products],
  )
  const initialColor = normalizePromoBannerColor(announcement?.tone)
  const [color, setColor] = useState(initialColor)
  const [html, setHtml] = useState(announcement?.html || EMPTY_HTML)
  const [selectedIds, setSelectedIds] = useState<string[]>(announcement?.productIds || [])

  const previewProducts = useMemo(() => {
    const byId = new Map(productOptions.map((product) => [product.id, product]))
    const picked = selectedIds
      .map((id) => byId.get(id))
      .filter((product): product is ProductOption => Boolean(product))
      .slice(0, 4)
    if (picked.length >= 2) return picked
    for (const product of productOptions) {
      if (picked.some((item) => item.id === product.id)) continue
      picked.push(product)
      if (picked.length >= 4) break
    }
    return picked.slice(0, 4)
  }, [productOptions, selectedIds])

  function toggleProduct(id: string) {
    setSelectedIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id)
      if (current.length >= 4) return [...current.slice(1), id]
      return [...current, id]
    })
  }

  return (
    <form action={submitTritonisShopAnnouncementForm} className="space-y-4">
      {announcement?.id ? <input type="hidden" name="id" value={announcement.id} /> : null}
      <input type="hidden" name="tone" value={color} />

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-slate-700">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            Aperçu en direct
          </p>
          <p className="text-[11px] text-slate-400">Avant enregistrement</p>
        </div>
        <div className="p-3 md:p-4">
          <div
            className="ts-admin-promo-preview relative flex min-h-[11rem] items-center overflow-hidden rounded-xl px-4 py-5 md:min-h-[13rem] md:px-6"
            style={{ backgroundColor: normalizePromoBannerColor(color) }}
          >
            <div className="relative z-[1] max-w-[55%] shrink-0 pr-3">
              <div
                className="ts-admin-promo-html"
                dangerouslySetInnerHTML={{ __html: html || EMPTY_HTML }}
              />
            </div>
            <div className="ml-auto flex max-w-[48%] flex-wrap justify-end gap-2">
              {previewProducts.map((product) => (
                <div
                  key={product.id}
                  className="relative h-16 w-16 overflow-hidden rounded-lg bg-white/55 shadow-sm md:h-20 md:w-20"
                >
                  {product.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={product.image} alt="" className="h-full w-full object-contain p-1" />
                  ) : (
                    <span className="flex h-full items-center justify-center px-1 text-center text-[9px] text-slate-500">
                      {product.label}
                    </span>
                  )}
                </div>
              ))}
              {!previewProducts.length ? (
                <p className="text-xs text-slate-600">Sélectionnez des produits pour les vignettes</p>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <HtmlEditor
        name="htmlFr"
        label="Contenu (HTML) — zone texte du bandeau"
        defaultValue={announcement?.html || EMPTY_HTML}
        placeholder="Titre et texte de l’offre…"
        tall
        onChange={setHtml}
      />
      <p className="text-xs text-slate-500">
        Astuce : utilisez <code className="rounded bg-slate-100 px-1">ts-promo-title</code> et{" "}
        <code className="rounded bg-slate-100 px-1">ts-promo-deal</code> pour garder le style du bandeau.
      </p>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="block text-sm md:col-span-2">
          <span className="mb-1 block text-xs text-slate-500">Couleur du bandeau</span>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="color"
              value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : "#d4c2ee"}
              onChange={(e) => setColor(e.target.value.toLowerCase())}
              className="h-11 w-14 cursor-pointer rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700"
              aria-label="Choisir une couleur"
            />
            <input
              type="text"
              value={color}
              onChange={(e) => {
                const next = e.target.value.trim()
                if (/^#[0-9a-fA-F]{0,6}$/.test(next) || next === "") setColor(next.toLowerCase() || "#")
                if (/^#[0-9a-fA-F]{6}$/.test(next)) setColor(next.toLowerCase())
              }}
              onBlur={() => setColor(normalizePromoBannerColor(color))}
              spellCheck={false}
              className={`${inputClass} max-w-[9rem] font-mono uppercase`}
              placeholder="#d4c2ee"
            />
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setColor(preset)}
                className="h-7 w-7 rounded-full border border-black/10 shadow-sm"
                style={{ backgroundColor: preset }}
                aria-label={`Couleur ${preset}`}
                title={preset}
              />
            ))}
          </div>
        </div>
        <label className="block text-sm">
          <span className="mb-1 block text-xs text-slate-500">Ordre</span>
          <input name="sortOrder" type="number" defaultValue={announcement?.sortOrder ?? 0} className={inputClass} />
        </label>
        <label className="block text-sm md:col-span-2">
          <span className="mb-1 block text-xs text-slate-500">Lien au clic</span>
          <input
            name="href"
            defaultValue={announcement?.href || "/tritonis-shop/produits"}
            placeholder="/tritonis-shop/produits"
            className={inputClass}
          />
        </label>
        <label className="flex items-end gap-2 pb-2 text-sm">
          <input type="checkbox" name="isActive" defaultChecked={announcement?.isActive !== false} />
          Visible sur l’accueil
        </label>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-xs text-slate-500">Produits affichés (max 4 — vignettes à droite)</legend>
        <div className="grid max-h-48 gap-1 overflow-y-auto rounded-lg border border-slate-200 p-3 dark:border-slate-700 sm:grid-cols-2">
          {productOptions.map((product) => (
            <label key={product.id} className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                name="productIds"
                value={product.id}
                checked={selectedIds.includes(product.id)}
                onChange={() => toggleProduct(product.id)}
              />
              <span className="truncate">{product.label}</span>
            </label>
          ))}
          {!productOptions.length ? <p className="text-xs text-slate-400">Aucun produit.</p> : null}
        </div>
      </fieldset>

      <div className="flex flex-wrap gap-2">
        <button type="submit" className="rounded-lg bg-[#f05a28] px-4 py-2 text-sm font-medium text-white">
          {announcement?.id ? "Enregistrer" : "Créer la slide"}
        </button>
        {announcement?.id ? (
          <button
            type="submit"
            formAction={deleteTritonisShopAnnouncementForm}
            className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            Supprimer
          </button>
        ) : null}
      </div>

      <style>{`
        .ts-admin-promo-html :is(h1, h2, h3, .ts-promo-title) {
          margin: 0;
          font-size: clamp(1.35rem, 3vw, 2.1rem);
          font-weight: 700;
          line-height: 1.05;
          letter-spacing: -0.035em;
          color: #141414;
        }
        .ts-admin-promo-html :is(p, .ts-promo-deal) {
          margin: 0.4rem 0 0;
          font-size: clamp(0.95rem, 1.6vw, 1.2rem);
          font-weight: 400;
          line-height: 1.25;
          color: #222;
        }
        .ts-admin-promo-html a {
          color: inherit;
          text-decoration: underline;
        }
      `}</style>
    </form>
  )
}
