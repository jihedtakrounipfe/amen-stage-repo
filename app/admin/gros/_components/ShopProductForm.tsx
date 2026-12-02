import { redirect } from "next/navigation"
import { deleteShopProduct, saveShopProduct, type ShopAdminChannel } from "@/app/actions/amen-shop-admin"
import { SHOP_KIND_OPTIONS } from "@/lib/amen-shop-catalog"
import { shopJsonFr, specsToLines } from "../_components/shop-admin-utils"

type CategoryOption = { slug: string; label: string; parentSlug?: string | null }

type ProductValues = {
  id?: string
  nameFr?: string
  nameEn?: string
  nameAr?: string
  descriptionFr?: string
  descriptionEn?: string
  descriptionAr?: string
  specFr?: string
  specEn?: string
  specAr?: string
  specs?: string
  categorySlug?: string
  channel?: string
  kind?: string | null
  moq?: number
  priceTnd?: number
  sortOrder?: number
  isActive?: boolean
}

function productsBasePath(channel: ShopAdminChannel) {
  return channel === "retail" ? "/admin/gros/detail/produits" : "/admin/gros/produits"
}

export function ShopProductForm({
  channel,
  categories,
  product,
}: {
  channel: ShopAdminChannel
  categories: CategoryOption[]
  product?: ProductValues
}) {
  const basePath = productsBasePath(channel)
  const channelLabel = channel === "wholesale" ? "Vente en gros" : "Vente au détail"

  async function save(formData: FormData) {
    "use server"
    formData.set("channel", channel)
    const res = await saveShopProduct(formData)
    if (!res.ok) throw new Error(res.error)
    redirect(`${productsBasePath(res.channel)}/${res.id}`)
  }

  async function remove() {
    "use server"
    if (!product?.id) return
    await deleteShopProduct(product.id)
    redirect(basePath)
  }

  return (
    <form action={save} className="space-y-6">
      {product?.id ? <input type="hidden" name="id" value={product.id} /> : null}
      <input type="hidden" name="channel" value={channel} />

      <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-600">
        Canal fixe : <strong>{channelLabel}</strong>
      </p>

      <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-2">
        {product?.id ? (
          <label className="block text-sm md:col-span-2">
            <span className="mb-1 block text-slate-600">Identifiant produit</span>
            <input
              readOnly
              value={product.id}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-slate-700"
            />
          </label>
        ) : (
          <Field
            label="Identifiant produit"
            name="newId"
            required
            placeholder="ex. smartphone-6-128"
            className="md:col-span-2"
          />
        )}
        <Field label="Nom (FR)" name="nameFr" required defaultValue={product?.nameFr} />
        <Field label="Nom (EN)" name="nameEn" defaultValue={product?.nameEn} />
        <Field label="Nom (AR)" name="nameAr" defaultValue={product?.nameAr} />
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Catégorie</span>
          <select
            name="categorySlug"
            required
            defaultValue={product?.categorySlug || categories[0]?.slug}
            className="w-full rounded-lg border border-slate-200 px-3 py-2"
          >
            {categories.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-slate-600">Type (similaires)</span>
          <select
            name="kind"
            defaultValue={product?.kind || ""}
            className="w-full rounded-lg border border-slate-200 px-3 py-2"
          >
            <option value="">—</option>
            {SHOP_KIND_OPTIONS.map((kind) => (
              <option key={kind.value} value={kind.value}>
                {kind.label}
              </option>
            ))}
          </select>
        </label>
        <Field
          label="Prix TND"
          name="priceTnd"
          type="number"
          required
          defaultValue={product?.priceTnd ?? 0}
        />
        <Field label="MOQ" name="moq" type="number" required defaultValue={product?.moq ?? 1} />
        <Field label="Ordre" name="sortOrder" type="number" defaultValue={product?.sortOrder ?? 0} />
        <label className="flex items-center gap-2 text-sm md:col-span-2">
          <input type="checkbox" name="isActive" defaultChecked={product?.isActive ?? true} />
          Produit visible sur le site
        </label>
      </section>

      <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-2">
        <Field
          label="Description courte (FR)"
          name="descriptionFr"
          defaultValue={product?.descriptionFr}
          textarea
        />
        <Field label="Description (EN)" name="descriptionEn" defaultValue={product?.descriptionEn} textarea />
        <Field label="Description (AR)" name="descriptionAr" defaultValue={product?.descriptionAr} textarea />
        <Field label="Spec résumé (FR)" name="specFr" defaultValue={product?.specFr} />
        <Field label="Spec résumé (EN)" name="specEn" defaultValue={product?.specEn} />
        <Field label="Spec résumé (AR)" name="specAr" defaultValue={product?.specAr} />
        <label className="block text-sm md:col-span-2">
          <span className="mb-1 block text-slate-600">
            Caractéristiques (une par ligne, format `Libellé: valeur`)
          </span>
          <textarea
            name="specs"
            rows={6}
            defaultValue={product?.specs}
            className="w-full rounded-lg border border-slate-200 px-3 py-2"
            placeholder={"Écran: 6,5\"\nMémoire: 128 Go"}
          />
        </label>
      </section>

      <div className="flex flex-wrap gap-3">
        <button type="submit" className="rounded-lg bg-[#fd5300] px-4 py-2 text-sm font-medium text-white">
          Enregistrer
        </button>
        {product?.id ? (
          <button
            formAction={remove}
            className="rounded-lg border border-red-200 px-4 py-2 text-sm text-red-600"
          >
            Supprimer
          </button>
        ) : null}
      </div>
    </form>
  )
}

function Field({
  label,
  name,
  defaultValue,
  required,
  type = "text",
  textarea,
  placeholder,
  className,
}: {
  label: string
  name: string
  defaultValue?: string | number
  required?: boolean
  type?: string
  textarea?: boolean
  placeholder?: string
  className?: string
}) {
  return (
    <label className={`block text-sm ${className || ""}`}>
      <span className="mb-1 block text-slate-600">{label}</span>
      {textarea ? (
        <textarea
          name={name}
          required={required}
          rows={3}
          defaultValue={defaultValue}
          className="w-full rounded-lg border border-slate-200 px-3 py-2"
        />
      ) : (
        <input
          name={name}
          type={type}
          required={required}
          placeholder={placeholder}
          defaultValue={defaultValue}
          className="w-full rounded-lg border border-slate-200 px-3 py-2"
        />
      )}
    </label>
  )
}

export function productToFormValues(product: {
  id: string
  name: unknown
  description: unknown
  spec: unknown
  specs: unknown
  categorySlug: string
  channel: string
  kind: string | null
  moq: number
  priceTnd: number
  sortOrder: number
  isActive: boolean
}): ProductValues {
  const name = product.name as { fr?: string; en?: string; ar?: string }
  const description = product.description as { fr?: string; en?: string; ar?: string }
  const spec = product.spec as { fr?: string; en?: string; ar?: string }
  return {
    id: product.id,
    nameFr: name?.fr || shopJsonFr(product.name),
    nameEn: name?.en || "",
    nameAr: name?.ar || "",
    descriptionFr: description?.fr || "",
    descriptionEn: description?.en || "",
    descriptionAr: description?.ar || "",
    specFr: spec?.fr || "",
    specEn: spec?.en || "",
    specAr: spec?.ar || "",
    specs: specsToLines(product.specs),
    categorySlug: product.categorySlug,
    channel: product.channel,
    kind: product.kind,
    moq: product.moq,
    priceTnd: product.priceTnd,
    sortOrder: product.sortOrder,
    isActive: product.isActive,
  }
}
