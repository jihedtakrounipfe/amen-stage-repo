import { updateProduct } from "@/app/actions/product"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { ProductType, ProductStatus } from "@prisma/client"
import { redirect } from "next/navigation"
import Link from "next/link"
import { DeleteProductDialog } from "./_components/DeleteProductDialog"

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("trading:products:read")

  const { id } = await params
  const product = await prisma.product.findUnique({
    where: { id },
  })

  if (!product) {
    redirect("/admin/trading/products")
  }

  const description = (product.description as any) || {}
  const metadata = (product.metadata as any) || {}

  async function update(formData: FormData) {
    "use server"
    const name = String(formData.get("name") || "")
    const type = String(formData.get("type")) as ProductType
    const category = formData.get("category") ? String(formData.get("category")) : undefined
    const price = parseFloat(String(formData.get("price") || "0"))
    const currency = String(formData.get("currency") || "USD")
    const quantity = formData.get("quantity") ? parseInt(String(formData.get("quantity"))) : undefined
    const status = String(formData.get("status")) as ProductStatus

    const descriptionFr = formData.get("descriptionFr") ? String(formData.get("descriptionFr")) : undefined
    const descriptionEn = formData.get("descriptionEn") ? String(formData.get("descriptionEn")) : undefined
    const descriptionAr = formData.get("descriptionAr") ? String(formData.get("descriptionAr")) : undefined

    const newDescription =
      descriptionFr || descriptionEn || descriptionAr
        ? {
            ...(descriptionFr && { fr: descriptionFr }),
            ...(descriptionEn && { en: descriptionEn }),
            ...(descriptionAr && { ar: descriptionAr }),
          }
        : undefined

    await updateProduct(id, {
      name,
      type,
      category,
      price,
      currency,
      quantity,
      status,
      description: newDescription,
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            {product.name}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Détails et édition du produit
          </p>
        </div>
        <div className="flex gap-2">
          <DeleteProductDialog productId={id} productName={product.name} />
          <Link
            href="/admin/trading/products"
            className="inline-flex items-center gap-2 px-4 py-2 border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-sm font-medium rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-all"
          >
            Retour
          </Link>
        </div>
      </div>

      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Informations du produit</h2>
        </div>
        <div className="p-6">
          <form action={update} className="space-y-6">
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Nom <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="name"
                  defaultValue={product.name}
                  required
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Type <span className="text-red-500">*</span>
                </label>
                <select
                  name="type"
                  defaultValue={product.type}
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  required
                >
                  <option value="OTHER">Autre</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Catégorie
                </label>
                <input
                  type="text"
                  name="category"
                  defaultValue={product.category || ""}
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Prix <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  name="price"
                  defaultValue={product.price}
                  required
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Devise
                </label>
                <input
                  type="text"
                  name="currency"
                  defaultValue={product.currency}
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Quantité
                </label>
                <input
                  type="number"
                  name="quantity"
                  defaultValue={product.quantity || ""}
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Statut <span className="text-red-500">*</span>
                </label>
                <select
                  name="status"
                  defaultValue={product.status}
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  required
                >
                  <option value={ProductStatus.ACTIVE}>Actif</option>
                  <option value={ProductStatus.INACTIVE}>Inactif</option>
                  <option value={ProductStatus.DISCONTINUED}>Discontinué</option>
                </select>
              </div>
            </div>
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Description (multilingue)</h3>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-slate-600 dark:text-slate-400">Français</label>
                  <textarea
                    name="descriptionFr"
                    rows={4}
                    defaultValue={description.fr || ""}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-slate-600 dark:text-slate-400">Anglais</label>
                  <textarea
                    name="descriptionEn"
                    rows={4}
                    defaultValue={description.en || ""}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-slate-600 dark:text-slate-400">Arabe</label>
                  <textarea
                    name="descriptionAr"
                    rows={4}
                    defaultValue={description.ar || ""}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end pt-4 border-t border-slate-200 dark:border-slate-700">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-semibold rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl hover:shadow-[rgba(62,78,111,0.35)] transition-all duration-300"
              >
                Enregistrer les modifications
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

