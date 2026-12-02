"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { logoutAmenShopCustomer, updateAmenShopProfile } from "@/app/actions/amen-shop-auth"

export function GrosProfileForm({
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
      const result = await updateAmenShopProfile(formData)
      setMessage(result.ok ? "Profil mis à jour." : result.error)
      router.refresh()
    })
  }

  function logout() {
    start(async () => {
      await logoutAmenShopCustomer()
      router.push(homeHref)
      router.refresh()
    })
  }

  return (
    <div className="shop-account-card max-w-xl">
      <h2 className="text-lg font-bold text-[color:var(--ink)]">Informations personnelles</h2>
      <form action={save} className="shop-auth-form mt-6">
        <label>
          <span>Nom</span>
          <input name="name" required defaultValue={name} />
        </label>
        <label>
          <span>E-mail</span>
          <input value={email} disabled />
        </label>
        <label>
          <span>Téléphone</span>
          <input name="phone" type="tel" defaultValue={phone || ""} />
        </label>
        {message ? <p className="text-sm font-medium text-[color:var(--brand)]">{message}</p> : null}
        <div className="flex flex-wrap gap-3">
          <button type="submit" className="shop-btn-accent" disabled={pending}>
            Enregistrer
          </button>
          <button type="button" className="shop-btn" onClick={logout} disabled={pending}>
            Se déconnecter
          </button>
        </div>
      </form>
    </div>
  )
}
