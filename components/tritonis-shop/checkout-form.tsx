"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { placeShopOrder } from "@/app/actions/tritonis-shop-store"
import { formatShopMoney, shippingFeeFor } from "@/lib/tritonis-shop-commerce"

type Address = {
  id: string
  label: string | null
  fullName: string
  phone: string
  line1: string
  line2: string | null
  city: string
  region: string | null
  postalCode: string
  country: string
  isDefault: boolean
}

type Line = {
  name: string
  quantity: number
  price: number
  currency: string
}

export function TritonisShopCheckoutForm({
  locale,
  customer,
  addresses,
  items,
  confirmationBase,
}: {
  locale: string
  customer: { name: string; email: string; phone: string | null }
  addresses: Address[]
  items: Line[]
  confirmationBase: string
}) {
  const router = useRouter()
  const defaultAddr = addresses.find((a) => a.isDefault) || addresses[0]
  const [country, setCountry] = useState(defaultAddr?.country || "Canada")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const shipping = useMemo(() => shippingFeeFor(country, subtotal), [country, subtotal])
  const currency = items[0]?.currency || "CAD"

  function onSubmit(formData: FormData) {
    setError(null)
    formData.set("locale", locale)
    start(async () => {
      const result = await placeShopOrder(formData)
      if (!result.ok) {
        setError(result.error)
        return
      }
      router.push(`${confirmationBase}/${result.number}`)
      router.refresh()
    })
  }

  function applyAddress(id: string) {
    const addr = addresses.find((a) => a.id === id)
    if (!addr) return
    const form = document.getElementById("ts-checkout") as HTMLFormElement | null
    if (!form) return
    const set = (name: string, value: string) => {
      const el = form.elements.namedItem(name) as HTMLInputElement | null
      if (el) el.value = value
    }
    set("shippingName", addr.fullName)
    set("shippingPhone", addr.phone)
    set("shippingLine1", addr.line1)
    set("shippingLine2", addr.line2 || "")
    set("shippingCity", addr.city)
    set("shippingRegion", addr.region || "")
    set("shippingPostal", addr.postalCode)
    set("shippingCountry", addr.country)
    setCountry(addr.country)
  }

  return (
    <form id="ts-checkout" action={onSubmit} className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-8">
        <section className="ts-store-card">
          <h2>Coordonnées</h2>
          <div className="ts-store-form !p-0 !shadow-none">
            <label>
              Nom
              <input name="fullName" required defaultValue={customer?.name || defaultAddr?.fullName || ""} />
            </label>
            <label>
              E-mail
              <input name="email" type="email" required defaultValue={customer?.email || ""} />
            </label>
            <label>
              Téléphone
              <input name="phone" type="tel" required defaultValue={customer?.phone || defaultAddr?.phone || ""} />
            </label>
          </div>
        </section>

        <section className="ts-store-card">
          <h2>Livraison</h2>
          {addresses.length ? (
            <label className="mb-4 block text-sm">
              Adresse enregistrée
              <select className="mt-1 w-full" defaultValue={defaultAddr?.id} onChange={(e) => applyAddress(e.target.value)}>
                {addresses.map((addr) => (
                  <option key={addr.id} value={addr.id}>
                    {addr.label || addr.line1} — {addr.city}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <div className="ts-store-form !p-0 !shadow-none">
            <label>
              Destinataire
              <input name="shippingName" required defaultValue={defaultAddr?.fullName || customer?.name || ""} />
            </label>
            <label>
              Téléphone livraison
              <input name="shippingPhone" required defaultValue={defaultAddr?.phone || customer?.phone || ""} />
            </label>
            <label>
              Adresse
              <input name="shippingLine1" required defaultValue={defaultAddr?.line1 || ""} />
            </label>
            <label>
              Complément
              <input name="shippingLine2" defaultValue={defaultAddr?.line2 || ""} />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                Ville
                <input name="shippingCity" required defaultValue={defaultAddr?.city || ""} />
              </label>
              <label>
                Province / région
                <input name="shippingRegion" defaultValue={defaultAddr?.region || ""} />
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                Code postal
                <input name="shippingPostal" required defaultValue={defaultAddr?.postalCode || ""} />
              </label>
              <label>
                Pays
                <input
                  name="shippingCountry"
                  required
                  defaultValue={defaultAddr?.country || "Canada"}
                  onChange={(e) => setCountry(e.target.value)}
                />
              </label>
            </div>
            {customer ? (
              <label className="!flex-row items-center gap-2">
                <input type="checkbox" name="saveAddress" className="h-4 w-4" defaultChecked={!addresses.length} />
                Enregistrer cette adresse dans mon compte
              </label>
            ) : null}
          </div>
        </section>

        <section className="ts-store-card">
          <h2>Paiement sécurisé</h2>
          <div className="space-y-3 text-sm">
            <input type="hidden" name="paymentMethod" value="TRANSFER" />
            <div className="rounded-xl border border-[var(--ts-line)] p-4">
              <strong>Paiement sécurisé</strong>
              <p className="mt-1 text-[var(--ts-muted)]">
                Les instructions vous sont envoyées après confirmation de la commande.
              </p>
            </div>
            <label>
              Notes (optionnel)
              <textarea name="notes" rows={3} className="mt-1 w-full rounded-xl border border-[var(--ts-line)] bg-transparent px-3 py-2" />
            </label>
          </div>
        </section>
      </div>

      <aside className="h-fit rounded-2xl border border-[var(--ts-line)] bg-[var(--ts-bg-card)] p-6">
        <h2 className="text-lg font-semibold">Votre commande</h2>
        <ul className="mt-4 space-y-2 text-sm">
          {items.map((item) => (
            <li key={item.name} className="flex justify-between gap-3">
              <span>
                {item.name} × {item.quantity}
              </span>
              <span>{formatShopMoney(item.price * item.quantity, item.currency, locale)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-2 border-t border-[var(--ts-line)] pt-4 text-sm">
          <div className="flex justify-between">
            <dt>Sous-total</dt>
            <dd>{formatShopMoney(subtotal, currency, locale)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Livraison</dt>
            <dd>{shipping === 0 ? "Offerte" : formatShopMoney(shipping, currency, locale)}</dd>
          </div>
          <div className="flex justify-between text-base font-semibold">
            <dt>Total</dt>
            <dd>{formatShopMoney(subtotal + shipping, currency, locale)}</dd>
          </div>
        </dl>
        {error ? <p className="ts-store-error mt-4">{error}</p> : null}
        <button type="submit" className="ts-btn-accent mt-6 w-full" disabled={pending || !items.length}>
          {pending ? "Validation…" : "Confirmer la commande"}
        </button>
      </aside>
    </form>
  )
}
