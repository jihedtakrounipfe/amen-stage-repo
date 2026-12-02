"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { upsertTritonisShopProduct } from "@/app/actions/tritonis-shop-admin"
import { specsToLines } from "@/lib/tritonis-shop-filters"
import { groupedCategoryOptions } from "@/lib/shop-category-tree"

type Product = {
  id: string
  categorySlug: string
  name: unknown
  description: unknown
  price: number
  currency: string
  origin: string | null
  specs?: unknown
  isActive: boolean
  sortOrder: number
  stockQty?: number
}

export function TritonisShopProductForm({
  categories,
  product,
}: {
  categories: Array<{ slug: string; label: string; parentSlug?: string | null }>
  product?: Product
}) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const categoryOptions = groupedCategoryOptions(categories)
  const nameFr =
    product?.name && typeof product.name === "object" && product.name !== null && "fr" in (product.name as object)
      ? String((product.name as { fr?: string }).fr || "")
      : ""
  const descFr =
    product?.description && typeof product.description === "object" && product.description !== null && "fr" in (product.description as object)
      ? String((product.description as { fr?: string }).fr || "")
      : ""

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setPending(true)
    setError(null)
    const formData = new FormData(e.currentTarget)
    const result = await upsertTritonisShopProduct(formData)
    setPending(false)
    if (!result.success) {
      setError(result.error || "Erreur")
      return
    }
    // Redirect to edit so images can be uploaded to Blob (same flow as Amen Shop / Cars)
    const nextId = "id" in result && result.id ? result.id : product?.id
    router.push(nextId ? `/admin/tritonis-shop/produits/${nextId}` : "/admin/tritonis-shop/produits")
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {product?.id ? <input type="hidden" name="id" value={product.id} /> : null}

      <label className="block">
        <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Nom (FR)</span>
        <input name="name_fr" required defaultValue={nameFr} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
      </label>

      <label className="block">
        <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Description (FR)</span>
        <textarea name="description_fr" rows={4} defaultValue={descFr} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Catégorie</span>
          <select name="categorySlug" defaultValue={product?.categorySlug || ""} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
            <option value="">—</option>
            {categoryOptions.map((c) => (
              <option key={c.slug} value={c.slug}>{c.label}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Nouvelle catégorie</span>
          <input
            name="newCategory"
            placeholder="Ou tapez un nom pour en créer une"
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
          />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Origine</span>
          <input name="origin" defaultValue={product?.origin || ""} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <label className="block">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Prix</span>
          <input name="price" type="number" step="0.01" required defaultValue={product?.price ?? ""} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Devise</span>
          <input name="currency" defaultValue={product?.currency || "CAD"} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Stock</span>
          <input name="stockQty" type="number" min={0} defaultValue={product?.stockQty ?? 25} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Ordre</span>
          <input name="sortOrder" type="number" defaultValue={product?.sortOrder ?? 0} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
        </label>
      </div>

      <label className="block">
        <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
          Caractéristiques (une par ligne, format Libellé: valeur)
        </span>
        <textarea
          name="specs"
          rows={7}
          defaultValue={specsToLines(product?.specs)}
          placeholder={"Marque: NovaBook\nRAM: 16 Go\nStockage: 512 Go SSD"}
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800"
        />
        <span className="mt-1 block text-xs text-slate-500">
          Ces champs deviennent des filtres dans la boutique (marque, RAM, stockage, matière…).
        </span>
      </label>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isActive" defaultChecked={product?.isActive ?? true} />
        Produit actif (visible sur le site)
      </label>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-[#f05a28] px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Enregistrement…" : product ? "Mettre à jour" : "Créer le produit"}
      </button>
    </form>
  )
}
