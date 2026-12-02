"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { deleteShopAddress, saveShopAddress } from "@/app/actions/tritonis-shop-store"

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

export function TritonisShopAddressBook({ addresses }: { addresses: Address[] }) {
  const router = useRouter()
  const [, start] = useTransition()

  function save(formData: FormData) {
    start(async () => {
      await saveShopAddress(formData)
      const form = document.getElementById("ts-new-address") as HTMLFormElement | null
      form?.reset()
      router.refresh()
    })
  }

  function remove(id: string) {
    start(async () => {
      await deleteShopAddress(id)
      router.refresh()
    })
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <ul className="space-y-4">
        {addresses.map((addr) => (
          <li key={addr.id} className="ts-store-card">
            <p className="font-semibold">
              {addr.label || "Adresse"} {addr.isDefault ? "· par défaut" : ""}
            </p>
            <p className="mt-2 text-sm text-[var(--ts-ink-soft)]">
              {addr.fullName}
              <br />
              {addr.line1}
              {addr.line2 ? `, ${addr.line2}` : ""}
              <br />
              {addr.city} {addr.postalCode}
              <br />
              {addr.country}
              <br />
              {addr.phone}
            </p>
            <button type="button" className="mt-4 text-sm text-red-600" onClick={() => remove(addr.id)}>
              Supprimer
            </button>
          </li>
        ))}
        {!addresses.length ? <p className="text-sm text-[var(--ts-muted)]">Aucune adresse enregistrée.</p> : null}
      </ul>

      <form id="ts-new-address" action={save} className="ts-store-card ts-store-form">
        <h2>Nouvelle adresse</h2>
        <label>
          Libellé
          <input name="label" placeholder="Domicile, bureau…" />
        </label>
        <label>
          Nom
          <input name="fullName" required />
        </label>
        <label>
          Téléphone
          <input name="phone" required />
        </label>
        <label>
          Adresse
          <input name="line1" required />
        </label>
        <label>
          Complément
          <input name="line2" />
        </label>
        <label>
          Ville
          <input name="city" required />
        </label>
        <label>
          Région
          <input name="region" />
        </label>
        <label>
          Code postal
          <input name="postalCode" required />
        </label>
        <label>
          Pays
          <input name="country" defaultValue="Canada" />
        </label>
        <label className="!flex-row items-center gap-2">
          <input type="checkbox" name="isDefault" className="h-4 w-4" />
          Adresse par défaut
        </label>
        <button type="submit" className="ts-btn-accent">
          Enregistrer
        </button>
      </form>
    </div>
  )
}
