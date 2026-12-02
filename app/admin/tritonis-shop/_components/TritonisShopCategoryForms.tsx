"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { deleteTritonisShopCategory, upsertTritonisShopCategory } from "@/app/actions/tritonis-shop-admin"

type ParentOption = { slug: string; label: string }

export function TritonisShopCategoryCreateForm({ parents }: { parents: ParentOption[] }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function save(formData: FormData) {
    setError(null)
    start(async () => {
      const result = await upsertTritonisShopCategory(formData)
      if (!result.ok) {
        setError(result.error)
        return
      }
      router.refresh()
    })
  }

  return (
    <form action={save} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 sm:items-end dark:border-slate-800 dark:bg-slate-900">
      <label className="block text-sm">
        <span className="font-medium text-slate-700 dark:text-slate-200">Nom</span>
        <input name="name_fr" required placeholder="ex. Jardin" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
      </label>
      <label className="block text-sm">
        <span className="font-medium text-slate-700 dark:text-slate-200">Catégorie parente</span>
        <select name="parentSlug" defaultValue="" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
          <option value="">— Catégorie principale</option>
          {parents.map((parent) => (
            <option key={parent.slug} value={parent.slug}>
              {parent.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm sm:col-span-2">
        <span className="font-medium text-slate-700 dark:text-slate-200">Description (optionnel)</span>
        <input name="description_fr" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
      </label>
      <input type="hidden" name="isActive" value="true" />
      <button type="submit" disabled={pending} className="h-10 rounded-lg bg-[#f05a28] px-4 text-sm font-semibold text-white disabled:opacity-60">
        {pending ? "…" : "Ajouter"}
      </button>
      {error ? <p className="text-sm text-red-600 sm:col-span-2">{error}</p> : null}
    </form>
  )
}

export function TritonisShopCategoryRowForm({
  slug,
  name,
  description,
  sortOrder,
  isActive,
  parentSlug,
  parents,
  canDelete,
  hasChildren,
}: {
  slug: string
  name: string
  description: string
  sortOrder: number
  isActive: boolean
  parentSlug: string | null
  parents: ParentOption[]
  canDelete: boolean
  hasChildren: boolean
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function save(formData: FormData) {
    setError(null)
    start(async () => {
      const result = await upsertTritonisShopCategory(formData)
      if (!result.ok) {
        setError(result.error)
        return
      }
      router.refresh()
    })
  }

  function remove() {
    setError(null)
    start(async () => {
      const result = await deleteTritonisShopCategory(slug)
      if (!result.ok) {
        setError(result.error)
        return
      }
      router.refresh()
    })
  }

  return (
    <form action={save} className="grid gap-2 md:grid-cols-[1fr_1fr_8rem_5rem_auto_auto] md:items-center">
      <input type="hidden" name="slug" value={slug} />
      <input name="name_fr" defaultValue={name} className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800" />
      <input name="description_fr" defaultValue={description} placeholder="Description" className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800" />
      {hasChildren ? <input type="hidden" name="parentSlug" value={parentSlug ?? ""} /> : null}
      <select
        name="parentSlug"
        defaultValue={parentSlug ?? ""}
        disabled={hasChildren}
        className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
      >
        <option value="">Principale</option>
        {parents
          .filter((parent) => parent.slug !== slug)
          .map((parent) => (
            <option key={parent.slug} value={parent.slug}>
              {parent.label}
            </option>
          ))}
      </select>
      <input name="sortOrder" type="number" defaultValue={sortOrder} className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800" />
      <label className="flex items-center gap-2 text-xs text-slate-600">
        <input type="checkbox" name="isActive" defaultChecked={isActive} />
        Active
      </label>
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60 dark:bg-white dark:text-slate-900">
          {pending ? "…" : "OK"}
        </button>
        {canDelete ? (
          <button type="button" disabled={pending} onClick={remove} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 disabled:opacity-60">
            Suppr.
          </button>
        ) : null}
      </div>
      {error ? <p className="text-sm text-red-600 md:col-span-6">{error}</p> : null}
    </form>
  )
}
