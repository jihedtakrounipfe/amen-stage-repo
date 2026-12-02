import { createSale } from "@/app/actions/sale"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit, SaleType } from "@prisma/client"
import { redirect } from "next/navigation"
import { ProductTypeToggle } from "./_components/ProductTypeToggle"
import { SaleImageUpload } from "../_components/SaleImageUpload"
import { SubmitButton } from "../_components/SubmitButton"

export default async function NewSalePage() {
  await requirePermission("trading:ventes:create")

  const clients = await prisma.user.findMany({
    where: { role: "CLIENT" },
    select: { id: true, name: true, email: true },
    take: 100,
  })

  const [vehicles, products, partners] = await Promise.all([
    prisma.vehicle.findMany({
      where: { businessUnit: BusinessUnit.TRADING },
      select: { id: true, brand: true, model: true, year: true, price: true },
      take: 100,
    }),
    prisma.product.findMany({
      where: { businessUnit: BusinessUnit.TRADING },
      select: { id: true, name: true, type: true, price: true, currency: true },
      take: 100,
    }),
    prisma.businessPartner.findMany({
      where: { businessUnit: BusinessUnit.TRADING, isActive: true },
      select: { id: true, name: true, type: true },
    }),
  ])

  async function create(formData: FormData) {
    "use server"
    const clientId = String(formData.get("clientId") || "")
    const productType = String(formData.get("productType") || "vehicle")
    const vehicleId = productType === "vehicle" ? String(formData.get("vehicleId") || "") : undefined
    const productId = productType === "product" ? String(formData.get("productId") || "") : undefined
    const saleType = String(formData.get("saleType")) as SaleType
    const amount = parseFloat(String(formData.get("amount") || "0"))
    const currency = String(formData.get("currency") || "USD")
    const saleDate = new Date(String(formData.get("saleDate") || new Date()))
    const deliveryDate = formData.get("deliveryDate") ? new Date(String(formData.get("deliveryDate"))) : undefined
    const partnerId = formData.get("partnerId") ? String(formData.get("partnerId")) : undefined
    const notes = formData.get("notes") ? String(formData.get("notes")) : undefined

    // Récupérer l'image depuis le champ hidden
    const imageUrl = String(formData.get("image") || "").trim()

    const res = await createSale({
      clientId,
      vehicleId,
      productId,
      saleType,
      amount,
      currency,
      saleDate,
      deliveryDate,
      partnerId,
      notes,
      businessUnit: BusinessUnit.TRADING,
    })

    if (res.success) {
      redirect(`/admin/trading/ventes/${(res as any).sale.id}`)
    }
  }

  return (
    <div className="space-y-6">
      <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
          Nouvelle vente
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
          Créer une nouvelle vente
        </p>
      </div>

      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Informations de la vente</h2>
        </div>
        <div className="p-6">
          <form action={create} className="space-y-6">
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Type de vente <span className="text-red-500">*</span>
                </label>
                <select
                  name="saleType"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  required
                >
                  <option value="DIRECTE">Vente directe</option>
                  <option value="TRIANGULAIRE">Trading triangulaire</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Client <span className="text-red-500">*</span>
                </label>
                <select
                  name="clientId"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  required
                >
                  <option value="">Sélectionner un client</option>
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.name || client.email}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Type de produit <span className="text-red-500">*</span>
                </label>
                <select
                  name="productType"
                  id="productType"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  required
                  defaultValue="vehicle"
                >
                  <option value="vehicle">Véhicule</option>
                  <option value="product">Autre produit</option>
                </select>
              </div>
              <div className="space-y-2" id="vehicleField">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Véhicule <span className="text-red-500">*</span>
                </label>
                <select
                  name="vehicleId"
                  id="vehicleId"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                >
                  <option value="">Sélectionner un véhicule</option>
                  {vehicles.map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.id}>
                      {vehicle.brand} {vehicle.model} {vehicle.year} - {vehicle.price} {vehicle.price ? "USD" : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2 hidden" id="productField">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Produit <span className="text-red-500">*</span>
                </label>
                <select
                  name="productId"
                  id="productId"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                >
                  <option value="">Sélectionner un produit</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} - {product.price} {product.currency || "USD"}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Partenaire (pour triangulaire)
                </label>
                <select
                  name="partnerId"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                >
                  <option value="">Aucun</option>
                  {partners.map((partner) => (
                    <option key={partner.id} value={partner.id}>
                      {partner.name} ({partner.type})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Montant <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  name="amount"
                  required
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Date de vente <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  name="saleDate"
                  required
                  defaultValue={new Date().toISOString().split("T")[0]}
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Date de livraison
                </label>
                <input
                  type="date"
                  name="deliveryDate"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Image
                </label>
                <SaleImageUpload />
                <input type="hidden" name="image" id="saleImageUrl" />
              </div>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Notes
              </label>
              <textarea
                name="notes"
                rows={3}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
              />
            </div>
            <div className="flex justify-end pt-4 border-t border-slate-200 dark:border-slate-700">
              <SubmitButton label="Créer la vente" />
            </div>
          </form>
        </div>
      </div>

      <ProductTypeToggle />
    </div>
  )
}

