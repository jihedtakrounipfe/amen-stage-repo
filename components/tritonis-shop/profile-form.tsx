"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { logoutShopCustomer, updateShopProfile } from "@/app/actions/tritonis-shop-store"

export function TritonisShopProfileForm({
  name,
  email,
  phone,
  homeHref,
}: {
  name: string
  email: string
  phone: string | null
  homeHref: string
}) {
  const router = useRouter()
  const [message, setMessage] = useState<string | null>(null)
  const [pending, start] = useTransition()

  function save(formData: FormData) {
    start(async () => {
      const result = await updateShopProfile(formData)
      setMessage(result.ok ? "Profil mis à jour." : result.error)
      router.refresh()
    })
  }

  function logout() {
    start(async () => {
      await logoutShopCustomer()
      router.push(homeHref)
      router.refresh()
    })
  }

  return (
    <div className="ts-store-card max-w-xl">
      <h2>Informations personnelles</h2>
      <form action={save} className="ts-store-form !p-0 !shadow-none">
        <label>
          Nom
          <input name="name" required defaultValue={name} />
        </label>
        <label>
          E-mail
          <input value={email} disabled />
        </label>
        <label>
          Téléphone
          <input name="phone" type="tel" defaultValue={phone || ""} />
        </label>
        {message ? <p className="text-sm text-[var(--ts-brand)]">{message}</p> : null}
        <div className="flex flex-wrap gap-3">
          <button type="submit" className="ts-btn-accent" disabled={pending}>
            Enregistrer
          </button>
          <button type="button" className="ts-btn-outline" onClick={logout} disabled={pending}>
            Se déconnecter
          </button>
        </div>
      </form>
    </div>
  )
}
