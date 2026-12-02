"use client"

import { useEffect, useRef, useState } from "react"
import { Mail, Clock, Send, CheckCircle2, Phone } from "lucide-react"
import { useTranslations } from "next-intl"
import { Turnstile, type TurnstileHandle } from "@/components/trading/turnstile"
import { getTurnstileSiteKey } from "@/lib/turnstile-config"
import { CarsLogo } from "@/components/cars/logo"
import { AMEN_EMAIL, AMEN_PHONE_DISPLAY, AMEN_PHONE_TEL } from "@/lib/amen-contact"

const inputClass =
  "mt-1.5 h-11 w-full border border-amen-gray-dark bg-white px-3 text-sm text-amen-text-dark outline-none transition-colors placeholder:text-amen-text-soft focus:border-[#0A0A0A] dark:bg-[#111] dark:focus:border-white"

export default function CarsContactPage() {
  const t = useTranslations("cars.contact")
  const turnstileRef = useRef<TurnstileHandle>(null)
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "",
    message: "",
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [captchaReady, setCaptchaReady] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [siteKey, setSiteKey] = useState<string | null>(null)

  useEffect(() => {
    setSiteKey(getTurnstileSiteKey(window.location.hostname) ?? null)
    const vehicle = new URLSearchParams(window.location.search).get("vehicle")
    if (vehicle) {
      setFormData((prev) => ({
        ...prev,
        subject: vehicle,
        message: `Bonjour, je suis intéressé par ${vehicle}. Merci de me recontacter.`,
      }))
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    const turnstileToken = turnstileRef.current?.getToken() || ""
    if (siteKey && !turnstileToken) {
      setFormError("captcha")
      return
    }
    setIsSubmitting(true)
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...formData,
          subject: `[Amen Cars] ${formData.subject}`,
          turnstileToken,
          businessUnit: "AMEN",
        }),
      })
      if (!res.ok) {
        turnstileRef.current?.reset()
        setCaptchaReady(false)
        setFormError("submit")
        setIsSubmitting(false)
        return
      }
      turnstileRef.current?.reset()
      setCaptchaReady(false)
      setSubmitted(true)
      setIsSubmitting(false)
    } catch {
      turnstileRef.current?.reset()
      setFormError("submit")
      setIsSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-amen-bg">
      <section className="bg-[#0A0A0A] px-4 pb-14 pt-28 text-white md:pb-16 md:pt-32">
        <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <CarsLogo size="lg" tone="dark" priority />
          <h1 className="mt-8 font-serif text-3xl font-medium tracking-tight md:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-3 max-w-lg text-sm font-light leading-relaxed text-white/70 md:text-base">
            {t("subtitle")}
          </p>
        </div>
      </section>

      <section className="px-4 py-10 md:py-14">
        <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[0.85fr_1.15fr] lg:gap-8">
          <div className="space-y-3">
            <a
              href={`tel:${AMEN_PHONE_TEL}`}
              className="block border border-amen-gray-dark bg-white p-5 transition hover:border-[#0A0A0A] dark:bg-[#111]"
            >
              <Phone className="h-4 w-4 text-[#E31B23]" />
              <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-amen-text-soft">
                {t("phone")}
              </p>
              <p className="mt-1.5 font-serif text-2xl text-amen-text-dark md:text-3xl">
                {AMEN_PHONE_DISPLAY}
              </p>
            </a>

            <a
              href={`mailto:${AMEN_EMAIL}`}
              className="block border border-amen-gray-dark bg-white p-5 transition hover:border-[#0A0A0A] dark:bg-[#111]"
            >
              <Mail className="h-4 w-4 text-[#E31B23]" />
              <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-amen-text-soft">
                {t("email")}
              </p>
              <p className="mt-1.5 break-all text-base font-medium text-amen-text-dark">{AMEN_EMAIL}</p>
            </a>

            <div className="border border-amen-gray-dark bg-white p-5 dark:bg-[#111]">
              <Clock className="h-4 w-4 text-[#E31B23]" />
              <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-amen-text-soft">
                {t("hours")}
              </p>
              <p className="mt-1.5 text-base text-amen-text-dark">{t("hoursWeek")}</p>
              <p className="mt-0.5 text-base text-amen-text-dark">{t("hoursSat")}</p>
              <p className="mt-3 text-sm cars-muted">{t("address")}</p>
            </div>
          </div>

          <div className="border border-amen-gray-dark bg-white p-5 dark:bg-[#111] md:p-7">
            <h2 className="font-serif text-2xl font-medium text-amen-text-dark">{t("formTitle")}</h2>
            <p className="mt-1.5 text-sm cars-muted">{t("subtitle")}</p>

            {submitted ? (
              <div className="mt-10 text-center">
                <CheckCircle2 className="mx-auto h-9 w-9 text-[#E31B23]" />
                <p className="mt-3 font-serif text-xl">{t("successTitle")}</p>
                <p className="mt-2 text-sm cars-muted">{t("successDescription")}</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <label className="block text-sm font-medium">
                  {t("name")}
                  <input
                    name="name"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                    placeholder={t("namePlaceholder")}
                    className={inputClass}
                  />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-medium">
                    {t("email")}
                    <input
                      name="email"
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                      placeholder={t("emailPlaceholder")}
                      className={inputClass}
                    />
                  </label>
                  <label className="block text-sm font-medium">
                    {t("phone")}
                    <input
                      name="phone"
                      value={formData.phone}
                      onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
                      placeholder={t("phonePlaceholder")}
                      className={inputClass}
                    />
                  </label>
                </div>
                <label className="block text-sm font-medium">
                  {t("subject")}
                  <input
                    name="subject"
                    required
                    value={formData.subject}
                    onChange={(e) => setFormData((p) => ({ ...p, subject: e.target.value }))}
                    placeholder={t("subjectPlaceholder")}
                    className={inputClass}
                  />
                </label>
                <label className="block text-sm font-medium">
                  {t("message")}
                  <textarea
                    name="message"
                    required
                    rows={4}
                    value={formData.message}
                    onChange={(e) => setFormData((p) => ({ ...p, message: e.target.value }))}
                    placeholder={t("messagePlaceholder")}
                    className={`${inputClass} h-auto py-2.5`}
                  />
                </label>
                {siteKey ? (
                  <Turnstile
                    ref={turnstileRef}
                    siteKey={siteKey}
                    onVerify={() => setCaptchaReady(true)}
                    onExpire={() => setCaptchaReady(false)}
                  />
                ) : (
                  <p className="text-sm text-red-600">{t("captchaNotConfigured")}</p>
                )}
                {formError === "captcha" ? (
                  <p className="text-sm text-red-600">{t("captchaRequired")}</p>
                ) : null}
                {formError === "submit" ? (
                  <p className="text-sm text-red-600">{t("submitFailed")}</p>
                ) : null}
                <button
                  type="submit"
                  disabled={isSubmitting || (!!siteKey && !captchaReady)}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 bg-[#0A0A0A] text-[11px] font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-[#E31B23] disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {isSubmitting ? t("sending") : t("send")}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </main>
  )
}
