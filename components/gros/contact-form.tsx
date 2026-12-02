"use client"

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { CheckCircle2, Loader2, Send } from "lucide-react"
import { Turnstile, type TurnstileHandle } from "@/components/trading/turnstile"
import { getTurnstileSiteKey } from "@/lib/turnstile-config"

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  subject: "",
  message: "",
}

export function ShopContactForm() {
  const t = useTranslations("gros.contact")
  const turnstileRef = useRef<TurnstileHandle>(null)
  const [formData, setFormData] = useState(emptyForm)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [siteKey, setSiteKey] = useState<string | null>(null)

  useEffect(() => {
    setSiteKey(getTurnstileSiteKey(window.location.hostname) ?? null)
  }, [])

  const update = (key: keyof typeof emptyForm) => (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => setFormData((prev) => ({ ...prev, [key]: event.target.value }))

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setFormError(null)

    const turnstileToken = turnstileRef.current?.getToken()
    if (!turnstileToken) {
      setFormError(t("captchaRequired"))
      return
    }

    setIsSubmitting(true)
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...formData,
          turnstileToken,
          businessUnit: "AMEN",
          source: "amen_shop",
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      turnstileRef.current?.reset()

      if (!res.ok) {
        setFormError(
          data.error === "CAPTCHA_FAILED" || data.error === "CAPTCHA_UNAVAILABLE"
            ? t("captchaFailed")
            : t("submitFailed"),
        )
        setIsSubmitting(false)
        return
      }

      setSubmitted(true)
      setIsSubmitting(false)
    } catch {
      turnstileRef.current?.reset()
      setFormError(t("submitFailed"))
      setIsSubmitting(false)
    }
  }

  if (submitted) {
    return (
      <div className="shop-card p-8 text-center md:p-10">
        <CheckCircle2 className="mx-auto h-9 w-9 text-[color:var(--brand)]" />
        <p className="mt-4 text-xl font-semibold">{t("successTitle")}</p>
        <p className="mt-2 text-sm text-[color:var(--muted)]">{t("successText")}</p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="shop-card p-5 md:p-7">
      <h2 className="text-2xl">{t("formTitle")}</h2>
      <div className="mt-6 space-y-4">
        <label className="block">
          <span className="shop-label">{t("name")}</span>
          <input
            required
            value={formData.name}
            onChange={update("name")}
            placeholder={t("namePlaceholder")}
            className="shop-field"
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="shop-label">{t("email")}</span>
            <input
              required
              type="email"
              value={formData.email}
              onChange={update("email")}
              placeholder={t("emailPlaceholder")}
              className="shop-field"
            />
          </label>
          <label className="block">
            <span className="shop-label">{t("phone")}</span>
            <input
              value={formData.phone}
              onChange={update("phone")}
              placeholder={t("phonePlaceholder")}
              className="shop-field"
            />
          </label>
        </div>
        <label className="block">
          <span className="shop-label">{t("subject")}</span>
          <input
            required
            value={formData.subject}
            onChange={update("subject")}
            placeholder={t("subjectPlaceholder")}
            className="shop-field"
          />
        </label>
        <label className="block">
          <span className="shop-label">{t("message")}</span>
          <textarea
            required
            rows={5}
            value={formData.message}
            onChange={update("message")}
            placeholder={t("messagePlaceholder")}
            className="shop-field"
          />
        </label>
      </div>

      <div className="mt-5">
        {siteKey ? (
          <Turnstile
            ref={turnstileRef}
            siteKey={siteKey}
            onVerify={() => setFormError(null)}
            onExpire={() => undefined}
            onError={() => undefined}
          />
        ) : (
          <p className="text-sm text-red-600">{t("captchaNotConfigured")}</p>
        )}
        {formError ? <p className="mt-3 text-sm font-medium text-red-600">{formError}</p> : null}
        <button
          type="submit"
          disabled={isSubmitting || !siteKey}
          className="shop-btn-accent mt-5 w-full disabled:opacity-60"
        >
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          {isSubmitting ? t("sending") : t("send")}
        </button>
      </div>
    </form>
  )
}
