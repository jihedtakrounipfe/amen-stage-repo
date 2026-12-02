import Link from "next/link"

type CategoryOption = { slug: string; label: string; parentSlug?: string | null }

export function AdminShopProductFilters({
  basePath,
  categories,
  values,
  bounds,
  hideMoqSort = false,
}: {
  basePath: string
  categories: CategoryOption[]
  values: {
    categorie: string
    min: string
    max: string
    statut: string
    tri: string
  }
  bounds: { min: number; max: number }
  hideMoqSort?: boolean
}) {
  const hasFilters = Boolean(values.categorie || values.min || values.max || values.statut || values.tri !== "featured")

  return (
    <form
      method="get"
      action={basePath}
      className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm"
    >
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Filtres</p>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
      <label className="block text-sm">
        <span className="mb-1 block text-slate-600">Catégorie</span>
        <select name="categorie" defaultValue={values.categorie} className="w-full rounded-lg border border-slate-200 px-3 py-2">
          <option value="">Toutes</option>
          {categories.map((category) => (
            <option key={category.slug} value={category.slug}>
              {category.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-slate-600">Statut</span>
        <select name="statut" defaultValue={values.statut} className="w-full rounded-lg border border-slate-200 px-3 py-2">
          <option value="">Tous</option>
          <option value="active">Actifs</option>
          <option value="hidden">Masqués</option>
        </select>
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-slate-600">Prix min</span>
        <input
          name="min"
          type="number"
          min={0}
          defaultValue={values.min}
          placeholder={String(bounds.min)}
          className="w-full rounded-lg border border-slate-200 px-3 py-2"
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-slate-600">Prix max</span>
        <input
          name="max"
          type="number"
          min={0}
          defaultValue={values.max}
          placeholder={String(bounds.max)}
          className="w-full rounded-lg border border-slate-200 px-3 py-2"
        />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-slate-600">Tri</span>
        <select name="tri" defaultValue={values.tri} className="w-full rounded-lg border border-slate-200 px-3 py-2">
          <option value="featured">Par défaut</option>
          <option value="price-asc">Prix croissant</option>
          <option value="price-desc">Prix décroissant</option>
          <option value="date-desc">Date ajout (récent)</option>
          <option value="date-asc">Date ajout (ancien)</option>
          <option value="name-asc">Nom A→Z</option>
          <option value="name-desc">Nom Z→A</option>
          {hideMoqSort ? null : <option value="moq-asc">MOQ croissant</option>}
        </select>
      </label>
      <div className="flex flex-wrap items-end gap-2 md:col-span-2 lg:col-span-2">
        <button
          type="submit"
          className="rounded-lg bg-[#fd5300] px-4 py-2 text-sm font-medium text-white shadow-sm shadow-[#fd5300]/20 hover:bg-[#e04800]"
        >
          Appliquer
        </button>
        {hasFilters ? (
          <Link href={basePath} className="text-sm text-slate-500 underline hover:text-[#fd5300]">
            Réinitialiser
          </Link>
        ) : null}
      </div>
      </div>
    </form>
  )
}
