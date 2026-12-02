import Link from "next/link"
import { redirect } from "next/navigation"
import { deleteShopCategory, listAdminShopCategories, saveShopCategory } from "@/app/actions/amen-shop-admin"
import { SHOP_ICON_OPTIONS } from "@/lib/amen-shop-catalog"
import { nestCategoryTree } from "@/lib/shop-category-tree"
import { shopJsonFr } from "../_components/shop-admin-utils"

export const dynamic = "force-dynamic"

type AdminCategory = Awaited<ReturnType<typeof listAdminShopCategories>>[number]

function CategoryEditor({
  category,
  parents,
}: {
  category: AdminCategory
  parents: Array<{ slug: string; label: string }>
}) {
  const name = category.name as { fr?: string; en?: string; ar?: string }
  const tagline = category.tagline as { fr?: string }
  const description = category.description as { fr?: string }
  const moq = category.moq as { fr?: string }
  const leadTime = category.leadTime as { fr?: string }
  const items = Array.isArray(category.items)
    ? category.items.map((item) => shopJsonFr(item)).join("\n")
    : ""
  const hasChildren = category._count.children > 0
  const canDelete = category._count.products === 0 && !hasChildren

  async function update(formData: FormData) {
    "use server"
    formData.set("slug", category.slug)
    const res = await saveShopCategory(formData)
    if (!res.ok) throw new Error(res.error)
    redirect("/admin/gros/categories")
  }

  async function remove() {
    "use server"
    const res = await deleteShopCategory(category.slug)
    if (!res.ok) throw new Error(res.error)
    redirect("/admin/gros/categories")
  }

  return (
    <form action={update} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium text-[#020d1e]">{shopJsonFr(category.name)}</p>
          <p className="text-xs text-slate-400">
            {category.slug}
            {category.parentSlug ? ` · sous-catégorie de ${category.parentSlug}` : " · catégorie principale"}
            {" · "}
            {category._count.products} produit(s)
            {hasChildren ? ` · ${category._count.children} sous-catégorie(s)` : ""}
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-600">
          <input type="checkbox" name="isActive" defaultChecked={category.isActive} />
          Active
        </label>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <input name="nameFr" defaultValue={name?.fr} className="rounded border px-3 py-2 text-sm" placeholder="Nom FR" />
        <input name="nameEn" defaultValue={name?.en} className="rounded border px-3 py-2 text-sm" placeholder="Nom EN" />
        <input name="taglineFr" defaultValue={tagline?.fr} className="rounded border px-3 py-2 text-sm" placeholder="Accroche" />
        <select name="icon" defaultValue={category.icon} className="rounded border px-3 py-2 text-sm">
          {SHOP_ICON_OPTIONS.map((icon) => (
            <option key={icon} value={icon}>
              {icon}
            </option>
          ))}
        </select>
        <label className="block text-sm md:col-span-2">
          <span className="mb-1 block text-xs text-slate-500">Catégorie parente</span>
          {hasChildren ? <input type="hidden" name="parentSlug" value={category.parentSlug ?? ""} /> : null}
          <select
            name="parentSlug"
            defaultValue={category.parentSlug ?? ""}
            disabled={hasChildren}
            className="w-full rounded border px-3 py-2 text-sm disabled:bg-slate-50"
          >
            <option value="">— Catégorie principale</option>
            {parents
              .filter((parent) => parent.slug !== category.slug)
              .map((parent) => (
                <option key={parent.slug} value={parent.slug}>
                  {parent.label}
                </option>
              ))}
          </select>
        </label>
        <input name="moqFr" defaultValue={moq?.fr} className="rounded border px-3 py-2 text-sm" placeholder="MOQ" />
        <input name="leadTimeFr" defaultValue={leadTime?.fr} className="rounded border px-3 py-2 text-sm" placeholder="Délai" />
        <input name="sortOrder" type="number" defaultValue={category.sortOrder} className="rounded border px-3 py-2 text-sm" />
        <textarea
          name="descriptionFr"
          defaultValue={description?.fr}
          rows={2}
          className="rounded border px-3 py-2 text-sm md:col-span-2"
          placeholder="Description"
        />
        <textarea
          name="itemsFr"
          defaultValue={items}
          rows={3}
          className="rounded border px-3 py-2 text-sm md:col-span-2"
          placeholder="Points forts (1 par ligne)"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="rounded bg-[#fd5300] px-3 py-1.5 text-xs font-medium text-white">
          Enregistrer
        </button>
        {canDelete ? (
          <button formAction={remove} className="rounded border border-slate-200 px-3 py-1.5 text-xs text-slate-600">
            Supprimer
          </button>
        ) : (
          <p className="self-center text-xs text-slate-400">
            Suppression possible seulement sans produits ni sous-catégories.
          </p>
        )}
      </div>
    </form>
  )
}

export default async function AdminShopCategoriesPage() {
  const categories = await listAdminShopCategories()
  const parents = categories
    .filter((category) => !category.parentSlug)
    .map((category) => ({ slug: category.slug, label: shopJsonFr(category.name) }))
  const groups = nestCategoryTree(categories)

  async function create(formData: FormData) {
    "use server"
    const res = await saveShopCategory(formData)
    if (!res.ok) throw new Error(res.error)
    redirect("/admin/gros/categories")
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400">Catalogue</p>
        <h1 className="mt-2 text-3xl text-[#020d1e]">Catégories & sous-catégories</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-500">
          Les catégories principales apparaissent en cartes. Les sous-catégories affinent les filtres : filtrer une
          famille inclut automatiquement ses sous-rayons.
        </p>
      </div>

      <form action={create} className="space-y-3 rounded-xl border border-dashed border-slate-300 bg-white p-5">
        <h2 className="font-semibold text-[#020d1e]">Nouvelle catégorie</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <input name="nameFr" required placeholder="Nom FR" className="rounded border px-3 py-2 text-sm" />
          <select name="icon" defaultValue="phone" className="rounded border px-3 py-2 text-sm">
            {SHOP_ICON_OPTIONS.map((icon) => (
              <option key={icon} value={icon}>
                {icon}
              </option>
            ))}
          </select>
          <label className="block text-sm md:col-span-2">
            <span className="mb-1 block text-xs text-slate-500">Catégorie parente (optionnel)</span>
            <select name="parentSlug" defaultValue="" className="w-full rounded border px-3 py-2 text-sm">
              <option value="">— Catégorie principale</option>
              {parents.map((parent) => (
                <option key={parent.slug} value={parent.slug}>
                  {parent.label}
                </option>
              ))}
            </select>
          </label>
          <input name="taglineFr" placeholder="Accroche" className="rounded border px-3 py-2 text-sm" />
          <input name="sortOrder" type="number" defaultValue={0} className="rounded border px-3 py-2 text-sm" />
          <input name="moqFr" placeholder="MOQ" className="rounded border px-3 py-2 text-sm" />
          <input name="leadTimeFr" placeholder="Délai" className="rounded border px-3 py-2 text-sm" />
          <textarea name="descriptionFr" rows={2} placeholder="Description" className="rounded border px-3 py-2 text-sm md:col-span-2" />
          <textarea name="itemsFr" rows={3} placeholder="Points forts (1 par ligne)" className="rounded border px-3 py-2 text-sm md:col-span-2" />
          <label className="flex items-center gap-2 text-sm md:col-span-2">
            <input type="checkbox" name="isActive" defaultChecked />
            Active
          </label>
        </div>
        <button type="submit" className="rounded bg-[#fd5300] px-3 py-1.5 text-xs font-medium text-white">
          Créer
        </button>
      </form>

      <div className="space-y-4">
        {groups.map(({ parent, children }) => (
          <div key={parent.slug} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="p-5">
              <CategoryEditor category={parent} parents={parents} />
            </div>
            {children.length ? (
              <div className="space-y-4 border-t border-slate-100 bg-slate-50/80 p-5">
                {children.map((child) => (
                  <div key={child.slug} className="rounded-lg border border-slate-200 bg-white p-4">
                    <CategoryEditor category={child} parents={parents} />
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </div>

      <p className="text-xs text-slate-400">
        <Link href="/admin/gros/produits" className="underline">
          Produits gros
        </Link>
      </p>
    </div>
  )
}
