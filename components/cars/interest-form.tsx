"use client"

import { useEffect, useRef, useState } from "react"
import { Turnstile, type TurnstileHandle } from "@/components/trading/turnstile"
import { getTurnstileSiteKey } from "@/lib/turnstile-config"

const fieldClass =
  "mt-1.5 h-11 w-full border border-amen-gray-dark bg-white px-3 text-sm text-amen-text-dark outline-none transition-colors placeholder:text-amen-text-soft focus:border-[#0A0A0A] dark:bg-[#111] dark:focus:border-white"

export function CarsInterestForm({
  vehicleTitle,
  labels,
}: {
  vehicleTitle: string
  labels: {
    title: string
    name: string
    phone: string
    email: string
    message: string
    send: string
    sending: string
    success: string
    error: string
    captcha: string
  }
}) {
  const turnstileRef = useRef<TurnstileHandle>(null)
  const [siteKey, setSiteKey] = useState<string | null>(null)
  const [captchaReady, setCaptchaReady] = useState(false)
  const [status, setStatus] = useState<"idle" | "sending" | "ok" | "error">("idle")
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    setSiteKey(getTurnstileSiteKey(window.location.hostname) ?? null)
  }, [])

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setFormError(null)
    const form = new FormData(e.currentTarget)
    const turnstileToken = turnstileRef.current?.getToken() || ""
    if (siteKey && !turnstileToken) {
      setFormError(labels.captcha)
      return
    }
    setStatus("sending")
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: String(form.get("name") || ""),
          email: String(form.get("email") || ""),
          phone: String(form.get("phone") || ""),
          subject: `[Amen Cars] Intérêt — ${vehicleTitle}`,
          message: String(form.get("message") || ""),
          turnstileToken,
          businessUnit: "AMEN",
        }),
      })
      if (!res.ok) {
        turnstileRef.current?.reset()
        setCaptchaReady(false)
        setStatus("error")
        setFormError(labels.error)
        return
      }
      turnstileRef.current?.reset()
      setCaptchaReady(false)
      setStatus("ok")
    } catch {
      turnstileRef.current?.reset()
      setStatus("error")
      setFormError(labels.error)
    }
  }

  if (status === "ok") {
    return (
      <div className="border border-amen-gray-dark bg-white p-5 dark:bg-[#111]">
        <span className="cars-rule mb-4" />
        <p className="font-serif text-xl">{labels.success}</p>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 border border-amen-gray-dark bg-white p-5 dark:bg-[#111]">
      <p className="font-serif text-xl font-medium">{labels.title}</p>
      <label className="block text-sm font-medium">
        {labels.name}
        <input id="cars-interest-name" name="name" required className={fieldClass} />
      </label>
      <label className="block text-sm font-medium">
        {labels.phone}
        <input id="cars-interest-phone" name="phone" type="tel" required className={fieldClass} />
      </label>
      <label className="block text-sm font-medium">
        {labels.email}
        <input id="cars-interest-email" name="email" type="email" required className={fieldClass} />
      </label>
      <label className="block text-sm font-medium">
        {labels.message}
        <textarea
          id="cars-interest-message"
          name="message"
          required
          rows={3}
          defaultValue={`Bonjour, je suis intéressé par ${vehicleTitle}. Merci de me recontacter.`}
          className={`${fieldClass} h-auto py-2.5`}
        />
      </label>
      {siteKey ? (
        <Turnstile
          ref={turnstileRef}
          siteKey={siteKey}
          onVerify={() => setCaptchaReady(true)}
          onExpire={() => setCaptchaReady(false)}
        />
      ) : null}
      {formError ? <p className="text-sm text-red-600">{formError}</p> : null}
      <button
        type="submit"
        disabled={status === "sending" || Boolean(siteKey && !captchaReady)}
        className="inline-flex h-11 w-full items-center justify-center bg-[#0A0A0A] text-[11px] font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-[#E31B23] disabled:opacity-50"
      >
        {status === "sending" ? labels.sending : labels.send}
      </button>
    </form>
  )
}
