"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff } from "lucide-react"
import {
  loginAmenShopCustomer,
  registerAmenShopCustomer,
} from "@/app/actions/amen-shop-auth"
import { GrosPhoneField } from "@/components/gros/phone-field"

export function GrosAuthForm({
  mode,
  nextHref,
}: {
  mode: "login" | "register"
  nextHref: string
}) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const [showPassword, setShowPassword] = useState(false)
  const [phoneNumber, setPhoneNumber] = useState("")

  function onSubmit(formData: FormData) {
    setError(null)
    if (mode === "register") {
      const national = phoneNumber.trim()
      if (national) formData.set("phone", `+216 ${national}`)
      else formData.delete("phone")
    }
    start(async () => {
      const result =
        mode === "login"
          ? await loginAmenShopCustomer(formData)
          : await registerAmenShopCustomer(formData)
      if (!result.ok) {
        setError(result.error)
        return
      }
      router.push(nextHref)
      router.refresh()
    })
  }

  return (
    <form action={onSubmit} className="shop-auth-form">
      {mode === "register" ? (
        <label>
          <span>
            Nom complet <span className="shop-req">*</span>
          </span>
          <input name="name" required autoComplete="name" placeholder="Mohamed Ben Ali" />
        </label>
      ) : null}

      <label>
        <span>
          E-mail <span className="shop-req">*</span>
        </span>
        <input name="email" type="email" required autoComplete="email" placeholder="vous@email.com" />
      </label>

      {mode === "register" ? (
        <label>
          <span>
            Téléphone <em>(optionnel)</em>
          </span>
          <GrosPhoneField number={phoneNumber} onNumberChange={setPhoneNumber} />
        </label>
      ) : null}

      <label>
        <span>
          Mot de passe <span className="shop-req">*</span>
        </span>
        <span className="shop-password-field">
          <input
            name="password"
            type={showPassword ? "text" : "password"}
            required
            minLength={mode === "register" ? 8 : undefined}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            placeholder={mode === "register" ? "Au moins 8 caractères" : "••••••••"}
          />
          <button
            type="button"
            className="shop-password-toggle"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </span>
      </label>

      {error ? (
        <p className="shop-auth-error" role="alert">
          {error}
        </p>
      ) : null}

      <button type="submit" className="shop-btn-accent w-full !h-12" disabled={pending}>
        {pending ? "Un instant…" : mode === "login" ? "Se connecter" : "Créer mon compte"}
      </button>
    </form>
  )
}
