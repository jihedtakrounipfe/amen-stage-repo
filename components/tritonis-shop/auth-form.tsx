"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff } from "lucide-react"
import { loginShopCustomer, registerShopCustomer } from "@/app/actions/tritonis-shop-store"
import { TritonisShopPhoneField } from "@/components/tritonis-shop/phone-field"
import { getDialCode } from "@/lib/phone-codes"

export function TritonisShopAuthForm({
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
  const [phoneCountry, setPhoneCountry] = useState("CA")
  const [phoneNumber, setPhoneNumber] = useState("")

  function onSubmit(formData: FormData) {
    setError(null)
    if (mode === "register") {
      const dial = getDialCode(phoneCountry)
      const national = phoneNumber.trim()
      if (national && dial) {
        formData.set("phone", `${dial} ${national}`)
      } else if (!national) {
        formData.delete("phone")
      }
    }
    start(async () => {
      const result =
        mode === "login" ? await loginShopCustomer(formData) : await registerShopCustomer(formData)
      if (!result.ok) {
        setError(result.error)
        return
      }
      router.push(nextHref)
      router.refresh()
    })
  }

  return (
    <form action={onSubmit} className="ts-auth-form">
      {mode === "register" ? (
        <label>
          <span>
            Nom complet <span className="ts-req">*</span>
          </span>
          <input name="name" required autoComplete="name" placeholder="Jean Dupont" />
        </label>
      ) : null}

      <label>
        <span>
          E-mail <span className="ts-req">*</span>
        </span>
        <input name="email" type="email" required autoComplete="email" placeholder="vous@email.com" />
      </label>

      {mode === "register" ? (
        <label>
          <span>
            Téléphone <em>(optionnel)</em>
          </span>
          <TritonisShopPhoneField
            countryCode={phoneCountry}
            onCountryCodeChange={setPhoneCountry}
            number={phoneNumber}
            onNumberChange={setPhoneNumber}
          />
        </label>
      ) : null}

      <label>
        <span>
          Mot de passe <span className="ts-req">*</span>
        </span>
        <span className="ts-password-field">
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
            className="ts-password-toggle"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </span>
      </label>

      {error ? (
        <p className="ts-auth-error" role="alert">
          {error}
        </p>
      ) : null}

      <button type="submit" className="ts-auth-submit" disabled={pending}>
        {pending ? "Un instant…" : mode === "login" ? "Se connecter" : "Créer mon compte"}
      </button>
    </form>
  )
}
