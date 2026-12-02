import { Tags } from "lucide-react"
import { listTritonisShopAdminCategories } from "@/app/actions/tritonis-shop-admin"
import {
  TritonisShopCategoryCreateForm,
  TritonisShopCategoryRowForm,
} from "@/app/admin/tritonis-shop/_components/TritonisShopCategoryForms"
import { categoryLabel } from "@/lib/tritonis-shop"
import { nestCategoryTree } from "@/lib/shop-category-tree"
import { getLocalizedText } from "@/lib/i18n"
import { requirePermission } from "@/lib/rbac"
import type { Prisma } from "@prisma/client"

export const dynamic = "force-dynamic"

export default async function TritonisShopCategoriesAdminPage() {
  await requirePermission("trading:shop:read")
  const categories = await listTritonisShopAdminCategories()
  const parents = categories
    .filter((cat) => !cat.parentSlug)
    .map((cat) => ({ slug: cat.slug, label: categoryLabel(cat.name) }))
  const groups = nestCategoryTree(categories)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Catégories & sous-catégories</h1>
        <p className="mt-2 text-sm text-slate-500">
          Éditables ici, visibles tout de suite dans le catalogue et les filtres. Filtrer une catégorie principale
          inclut ses sous-rayons.
        </p>
      </div>

      <TritonisShopCategoryCreateForm parents={parents} />

      <div className="space-y-4">
        {groups.map(({ parent, children }) => (
          <div
            key={parent.slug}
            className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="mb-2 text-xs text-slate-500">
              {parent.slug} · {parent._count.products} produit(s)
              {parent._count.children ? ` · ${parent._count.children} sous-catégorie(s)` : ""}
            </p>
            <TritonisShopCategoryRowForm
              slug={parent.slug}
              name={categoryLabel(parent.name)}
              description={getLocalizedText(parent.description as Prisma.JsonValue, "fr")}
              sortOrder={parent.sortOrder}
              isActive={parent.isActive}
              parentSlug={parent.parentSlug}
              parents={parents}
              canDelete={parent._count.products === 0 && parent._count.children === 0}
              hasChildren={parent._count.children > 0}
            />
            {children.length ? (
              <div className="mt-4 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                {children.map((cat) => (
                  <div key={cat.slug}>
                    <p className="mb-2 text-xs text-slate-500">
                      ↳ {cat.slug} · {cat._count.products} produit(s)
                    </p>
                    <TritonisShopCategoryRowForm
                      slug={cat.slug}
                      name={categoryLabel(cat.name)}
                      description={getLocalizedText(cat.description as Prisma.JsonValue, "fr")}
                      sortOrder={cat.sortOrder}
                      isActive={cat.isActive}
                      parentSlug={cat.parentSlug}
                      parents={parents}
                      canDelete={cat._count.products === 0 && cat._count.children === 0}
                      hasChildren={cat._count.children > 0}
                    />
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ))}
        {!categories.length ? (
          <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center text-slate-500">
            <Tags className="mx-auto mb-2 h-8 w-8 opacity-40" />
            Aucune catégorie.
          </p>
        ) : null}
      </div>
    </div>
  )
}
