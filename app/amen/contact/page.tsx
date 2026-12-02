"use client"

import { useEffect, useRef, useState } from "react"
import { Mail, Phone, MapPin, Clock, Send, CheckCircle2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useTranslations } from "next-intl"
import { Turnstile, type TurnstileHandle } from "@/components/trading/turnstile"
import { getTurnstileSiteKey } from "@/lib/turnstile-config"
import { AmenLogo } from "@/components/amen/logo"
import { AMEN_PHONE_DISPLAY, AMEN_PHONE_TEL } from "@/lib/amen-contact"

export default function ContactPage() {
  const t = useTranslations('amen.contact')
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
  const [captchaError, setCaptchaError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [siteKey, setSiteKey] = useState<string | null>(null)
  const [siteKeyReady, setSiteKeyReady] = useState(false)

  useEffect(() => {
    setSiteKey(getTurnstileSiteKey(window.location.hostname) ?? null)
    setSiteKeyReady(true)
  }, [])

  const handleCaptchaError = (errorCode?: string) => {
    setCaptchaReady(false)
    if (errorCode === "110200") {
      const host = typeof window !== "undefined" ? window.location.hostname : ""
      setCaptchaError(
        `Domaine non autorisé dans Cloudflare Turnstile (${host || "ce site"}). Ajoutez ce hostname dans le dashboard Cloudflare → Turnstile → Hostnames.`
      )
      return
    }
    if (errorCode === "110100" || errorCode === "110110" || errorCode === "400020" || errorCode === "400070") {
      setCaptchaError("Clé Turnstile invalide ou désactivée. Vérifiez NEXT_PUBLIC_TURNSTILE_SITE_KEY.")
      return
    }
    setCaptchaError("La vérification anti-spam a échoué. Rechargez la page et réessayez.")
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    if (!siteKey) {
      setFormError("captcha_not_configured")
      return
    }

    const turnstileToken = turnstileRef.current?.getToken()
    if (!turnstileToken) {
      setFormError("captcha_required")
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
        }),
      })

      const data = (await res.json().catch(() => ({}))) as { error?: string }

      if (!res.ok) {
        turnstileRef.current?.reset()
        setCaptchaReady(false)
        if (data.error === "CAPTCHA_FAILED" || data.error === "CAPTCHA_UNAVAILABLE") {
          setFormError("captcha_failed")
        } else {
          setFormError("submit_failed")
        }
        setIsSubmitting(false)
        return
      }

      turnstileRef.current?.reset()
      setCaptchaReady(false)
      setIsSubmitting(false)
      setSubmitted(true)
    } catch {
      turnstileRef.current?.reset()
      setCaptchaReady(false)
      setFormError("submit_failed")
      setIsSubmitting(false)
      return
    }

    setTimeout(() => {
      setSubmitted(false)
      setFormData({ name: "", email: "", phone: "", subject: "", message: "" })
    }, 3000)
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }))
  }

  return (
    <main className="min-h-screen pt-24 bg-amen-bg">
      <div className="mx-auto max-w-7xl px-4 py-16">
        {/* Header */}
        <div className="text-center mb-20">
          <div className="mb-10 flex justify-center">
            {/* Same fixed box for light/dark — no layout jump on theme switch */}
            <div className="relative h-52 w-[17.5rem] md:h-64 md:w-[22rem]">
              <AmenLogo
                layout="full-tagline"
                tone="light"
                priority
                className="absolute inset-0 flex items-center justify-center bg-transparent dark:hidden [&_img]:h-full [&_img]:w-auto [&_img]:max-w-full [&_img]:object-contain"
              />
              <AmenLogo
                layout="full-tagline"
                tone="dark"
                priority
                className="absolute inset-0 hidden items-center justify-center bg-transparent dark:flex [&_img]:h-full [&_img]:w-auto [&_img]:max-w-full [&_img]:object-contain"
              />
            </div>
          </div>
          <h1 className="text-4xl md:text-6xl font-bold text-amen-primary mb-8 font-serif">
            {t('title')}
          </h1>
          <p className="text-xl text-amen-text-light max-w-3xl mx-auto leading-relaxed">
            {t('subtitle')}
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-12">
          {/* Contact Info */}
          <div className="space-y-8 min-w-0">
            <Card className="border-2 border-amen-primary/30 bg-amen-bg-card rounded-2xl shadow-xl">
              <CardHeader className="p-8 bg-gradient-to-r from-amen-primary/10 to-transparent">
                <CardTitle className="text-3xl text-amen-primary font-serif">
                  {t('contactInfo.title')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6 p-8 pt-6">
                <div className="flex items-start space-x-4 p-5 rounded-xl bg-amen-primary/5 border border-amen-primary/20 hover:bg-amen-primary/10 transition-colors">
                  <div className="p-3 bg-amen-primary/15 rounded-lg">
                    <Phone className="h-6 w-6 text-amen-primary flex-shrink-0" />
                  </div>
                  <div>
                    <p className="text-amen-text-soft text-sm mb-1 font-medium">{t('contactInfo.phone')}</p>
                    <a href={`tel:${AMEN_PHONE_TEL}`} className="text-amen-text-dark hover:text-amen-primary transition-colors text-lg font-semibold">
                      {AMEN_PHONE_DISPLAY}
                    </a>
                  </div>
                </div>
                <div className="flex items-start space-x-4 p-5 rounded-xl bg-amen-primary/5 border border-amen-primary/20 hover:bg-amen-primary/10 transition-colors">
                  <div className="p-3 bg-amen-primary/15 rounded-lg">
                    <Mail className="h-6 w-6 text-amen-primary flex-shrink-0" />
                  </div>
                  <div>
                    <p className="text-amen-text-soft text-sm mb-1 font-medium">{t('contactInfo.email')}</p>
                    <a href="mailto:contact@amenglobal.tn" className="text-amen-text-dark hover:text-amen-primary transition-colors text-lg font-semibold break-all">
                      contact@amenglobal.tn
                    </a>
                  </div>
                </div>
                <div className="flex items-start space-x-4 p-5 rounded-xl bg-amen-primary/5 border border-amen-primary/20 hover:bg-amen-primary/10 transition-colors">
                  <div className="p-3 bg-amen-primary/15 rounded-lg">
                    <MapPin className="h-6 w-6 text-amen-primary flex-shrink-0" />
                  </div>
                  <div>
                    <p className="text-amen-text-soft text-sm mb-1 font-medium">{t('contactInfo.address')}</p>
                    <p className="text-amen-text-dark text-lg font-semibold">{t('contactInfo.location')}</p>
                  </div>
                </div>
                <div className="flex items-start space-x-4 p-5 rounded-xl bg-amen-primary/5 border border-amen-primary/20 hover:bg-amen-primary/10 transition-colors">
                  <div className="p-3 bg-amen-primary/15 rounded-lg">
                    <Clock className="h-6 w-6 text-amen-primary flex-shrink-0" />
                  </div>
                  <div>
                    <p className="text-amen-text-soft text-sm mb-1 font-medium">{t('contactInfo.hours')}</p>
                    <p className="text-amen-text-dark text-base font-semibold">{t('contactInfo.hoursWeek')}</p>
                    <p className="text-amen-text-dark text-base font-semibold">{t('contactInfo.hoursSat')}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Contact Form */}
          <Card className="border-2 border-amen-primary/30 bg-amen-bg-card shadow-xl rounded-2xl min-w-0">
            <CardHeader className="p-8 bg-gradient-to-r from-amen-primary/10 to-transparent">
              <CardTitle className="text-2xl text-amen-primary font-serif">
                {t('form.title')}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-8 pt-6">
              {submitted ? (
                <div className="p-8 rounded-xl bg-gradient-to-br from-amen-primary/10 to-amen-primary/5 border-2 border-amen-primary/30 text-center">
                  <div className="flex justify-center mb-4">
                    <div className="p-4 bg-amen-primary/20 rounded-full">
                      <CheckCircle2 className="h-12 w-12 text-amen-primary" />
                    </div>
                  </div>
                  <p className="text-amen-primary text-xl font-bold mb-2 font-serif">
                    {t('form.success.title')}
                  </p>
                  <p className="text-amen-text-light">
                    {t('form.success.description')}
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div>
                    <Label htmlFor="name" className="text-amen-text-dark font-semibold mb-2 block">
                      {t('form.name')}
                    </Label>
                    <Input
                      id="name"
                      name="name"
                      type="text"
                      required
                      value={formData.name}
                      onChange={handleChange}
                      className="bg-amen-bg-card border-2 border-amen-gray-dark text-amen-text-dark focus:border-amen-primary focus:ring-amen-primary/20 mt-2"
                      placeholder={t('form.namePlaceholder')}
                    />
                  </div>

                  <div>
                    <Label htmlFor="email" className="text-amen-text-dark font-semibold mb-2 block">
                      {t('form.email')}
                    </Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      required
                      value={formData.email}
                      onChange={handleChange}
                      className="bg-amen-bg-card border-2 border-amen-gray-dark text-amen-text-dark focus:border-amen-primary focus:ring-amen-primary/20 mt-2"
                      placeholder={t('form.emailPlaceholder')}
                    />
                  </div>

                  <div>
                    <Label htmlFor="phone" className="text-amen-text-dark font-semibold mb-2 block">
                      {t('form.phone')}
                    </Label>
                    <Input
                      id="phone"
                      name="phone"
                      type="tel"
                      value={formData.phone}
                      onChange={handleChange}
                      className="bg-amen-bg-card border-2 border-amen-gray-dark text-amen-text-dark focus:border-amen-primary focus:ring-amen-primary/20 mt-2"
                      placeholder={t('form.phonePlaceholder')}
                    />
                  </div>

                  <div>
                    <Label htmlFor="subject" className="text-amen-text-dark font-semibold mb-2 block">
                      {t('form.subject')}
                    </Label>
                    <Input
                      id="subject"
                      name="subject"
                      type="text"
                      required
                      value={formData.subject}
                      onChange={handleChange}
                      className="bg-amen-bg-card border-2 border-amen-gray-dark text-amen-text-dark focus:border-amen-primary focus:ring-amen-primary/20 mt-2"
                      placeholder={t('form.subjectPlaceholder')}
                    />
                  </div>

                  <div>
                    <Label htmlFor="message" className="text-amen-text-dark font-semibold mb-2 block">
                      {t('form.message')}
                    </Label>
                    <Textarea
                      id="message"
                      name="message"
                      required
                      value={formData.message}
                      onChange={handleChange}
                      className="bg-amen-bg-card border-2 border-amen-gray-dark text-amen-text-dark focus:border-amen-primary focus:ring-amen-primary/20 mt-2 min-h-[150px] resize-none"
                      placeholder={t('form.messagePlaceholder')}
                    />
                  </div>

                  {/* Captcha */}
                  <div className="space-y-2">
                    <Label className="text-amen-text-dark font-semibold mb-2 block">
                      {t('form.captcha')}
                    </Label>
                    {siteKey ? (
                      <div className="max-w-full overflow-x-auto">
                        <Turnstile
                          ref={turnstileRef}
                          siteKey={siteKey}
                          onVerify={() => {
                            setCaptchaError(null)
                            setCaptchaReady(true)
                          }}
                          onExpire={() => setCaptchaReady(false)}
                          onError={handleCaptchaError}
                        />
                      </div>
                    ) : siteKeyReady ? (
                      <p className="text-sm text-red-600">{t('form.captchaNotConfigured')}</p>
                    ) : null}
                    {captchaError && (
                      <p className="text-sm text-red-600">{captchaError}</p>
                    )}
                    {formError === "captcha_required" && (
                      <p className="text-sm text-red-600">{t('form.captchaRequired')}</p>
                    )}
                    {formError === "captcha_failed" && (
                      <p className="text-sm text-red-600">{t('form.submitFailed')}</p>
                    )}
                  </div>

                  {formError === "submit_failed" && (
                    <p className="text-sm text-red-600">{t('form.submitFailed')}</p>
                  )}

                  <Button
                    type="submit"
                    disabled={isSubmitting || !captchaReady}
                    className="w-full bg-amen-primary hover:bg-amen-primary-dark text-white font-semibold py-6 text-lg h-auto shadow-lg"
                  >
                    {isSubmitting ? (
                      t('form.sending')
                    ) : (
                      <>
                        <Send className="h-5 w-5 mr-2" />
                        {t('form.send')}
                      </>
                    )}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Additional Info Section */}
        <div className="mt-16 grid md:grid-cols-3 gap-8">
          <Card className="border-amen-primary/20 bg-amen-bg-card shadow-lg rounded-xl">
            <CardContent className="p-6 text-center">
              <div className="p-4 bg-amen-primary/10 rounded-full w-fit mx-auto mb-4">
                <Mail className="h-8 w-8 text-amen-primary" />
              </div>
              <h3 className="text-lg font-bold text-amen-primary mb-2 font-serif">{t('features.quickResponse.title')}</h3>
              <p className="text-amen-text-light text-sm">
                {t('features.quickResponse.description')}
              </p>
            </CardContent>
          </Card>
          <Card className="border-amen-primary/20 bg-amen-bg-card shadow-lg rounded-xl">
            <CardContent className="p-6 text-center">
              <div className="p-4 bg-amen-primary/10 rounded-full w-fit mx-auto mb-4">
                <Phone className="h-8 w-8 text-amen-primary" />
              </div>
              <h3 className="text-lg font-bold text-amen-primary mb-2 font-serif">{t('features.directSupport.title')}</h3>
              <p className="text-amen-text-light text-sm">
                {t('features.directSupport.description')}
              </p>
            </CardContent>
          </Card>
          <Card className="border-amen-primary/20 bg-amen-bg-card shadow-lg rounded-xl">
            <CardContent className="p-6 text-center">
              <div className="p-4 bg-amen-primary/10 rounded-full w-fit mx-auto mb-4">
                <Clock className="h-8 w-8 text-amen-primary" />
              </div>
              <h3 className="text-lg font-bold text-amen-primary mb-2 font-serif">{t('features.availability.title')}</h3>
              <p className="text-amen-text-light text-sm">
                {t('features.availability.description')}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  )
}


