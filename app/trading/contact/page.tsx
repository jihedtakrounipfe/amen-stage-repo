"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Mail, Phone, MapPin, Clock, Send, CheckCircle2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useTranslations } from "next-intl"
import { Turnstile, type TurnstileHandle } from "@/components/trading/turnstile"
import { PhoneField } from "@/components/trading/phone-field"
import { getDialCode } from "@/lib/phone-codes"
import { getTurnstileSiteKey } from "@/lib/turnstile-config"
import { TritonisLogo } from "@/components/trading/logo"
import { TritonisSloganBanner } from "@/components/trading/tritonis-slogan-banner"
import {
  TRADING_EMAIL,
  TRADING_PHONE_DISPLAY,
  TRADING_PHONE_TEL,
} from "@/lib/trading-contact"

export default function ContactPage() {
  const t = useTranslations('trading.contact')
  const tCommon = useTranslations('common')
  const turnstileRef = useRef<TurnstileHandle>(null)
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "",
    message: "",
  })
  const [phoneCountry, setPhoneCountry] = useState("TN")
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

    const dialCode = getDialCode(phoneCountry)
    const fullPhone =
      dialCode && formData.phone.trim()
        ? `${dialCode} ${formData.phone.trim()}`
        : formData.phone.trim()

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...formData,
          phone: fullPhone,
          turnstileToken,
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
      setPhoneCountry("TN")
    }, 3000)
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }))
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-trading-bg via-trading-gray-light to-trading-bg pt-20 overflow-x-hidden">
      <div className="mx-auto max-w-7xl px-4 py-8 md:py-10">
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="mb-4 flex w-full min-w-0 max-w-full flex-col items-center justify-center overflow-hidden">
            <TritonisLogo
              layout="wordmark"
              priority
              sizes="(max-width: 640px) 380px, 460px"
              className="mx-auto mb-1 flex max-w-full justify-center pb-0 [&_img]:mx-auto [&_img]:h-auto [&_img]:w-auto [&_img]:max-h-56 [&_img]:max-w-[min(100%,380px)] [&_img]:object-contain sm:[&_img]:max-h-64 md:[&_img]:max-h-72 md:[&_img]:max-w-[min(100%,460px)]"
            />
            <TritonisSloganBanner />
          </div>
          <h1 className="text-center text-5xl md:text-6xl font-bold text-gold-gradient mb-4 font-serif text-shadow-gold-soft">
            {t('title')}
          </h1>
          <p className="text-xl text-trading-text-light max-w-3xl mx-auto leading-relaxed text-center">
            {t('subtitle')}
          </p>
          {t.has('disclaimer') && (
            <p className="mx-auto mt-6 max-w-3xl rounded-xl border border-gold/20 bg-trading-bg-card px-4 py-3 text-sm text-trading-text-light text-center">
              {t('disclaimer')}
            </p>
          )}
          {t.has('catalogue') && (
            <div className="mt-6 flex justify-center">
              <Link href="/trading/vehicles/neuf">
                <Button variant="luxury" className="px-8 py-5 h-auto">
                  {t('catalogue')}
                </Button>
              </Link>
            </div>
          )}
        </div>

        <div className="grid md:grid-cols-2 gap-12">
          {/* Contact Info */}
          <div className="space-y-8 min-w-0">
            <Card className="border-2 border-gold/30 bg-trading-bg-card luxury-card rounded-2xl shadow-xl">
              <CardHeader className="p-8 bg-gradient-to-r from-gold/10 to-transparent">
                <CardTitle className="text-3xl text-gold font-serif">
                  {t('contactInfo.title')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6 p-8 pt-6">
                <div className="flex items-start space-x-4 p-5 rounded-xl bg-gold/5 border border-gold/20 hover:bg-gold/10 transition-colors">
                  <div className="p-3 bg-gold/15 rounded-lg">
                    <Phone className="h-6 w-6 text-gold flex-shrink-0" />
                  </div>
                  <div>
                    <p className="text-trading-text-light text-sm mb-1 font-medium">{t('contactInfo.phone')}</p>
                    {TRADING_PHONE_TEL ? (
                      <a href={`tel:${TRADING_PHONE_TEL}`} className="text-trading-text-dark hover:text-gold transition-colors text-lg font-semibold">
                        {TRADING_PHONE_DISPLAY}
                      </a>
                    ) : (
                      <p className="text-trading-text-dark text-lg font-semibold">
                        {TRADING_PHONE_DISPLAY}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-start space-x-4 p-5 rounded-xl bg-gold/5 border border-gold/20 hover:bg-gold/10 transition-colors">
                  <div className="p-3 bg-gold/15 rounded-lg">
                    <Mail className="h-6 w-6 text-gold flex-shrink-0" />
                  </div>
                  <div>
                    <p className="text-trading-text-light text-sm mb-1 font-medium">{t('contactInfo.email')}</p>
                    <a href={`mailto:${TRADING_EMAIL}`} className="text-trading-text-dark hover:text-gold transition-colors text-lg font-semibold break-all">
                      {TRADING_EMAIL}
                    </a>
                  </div>
                </div>
                <div className="flex items-start space-x-4 p-5 rounded-xl bg-gold/5 border border-gold/20 hover:bg-gold/10 transition-colors">
                  <div className="p-3 bg-gold/15 rounded-lg">
                    <MapPin className="h-6 w-6 text-gold flex-shrink-0" />
                  </div>
                  <div>
                    <p className="text-trading-text-light text-sm mb-1 font-medium">{t('contactInfo.address')}</p>
                    <p className="text-trading-text-dark text-lg font-semibold">{t('contactInfo.location')}</p>
                  </div>
                </div>
                <div className="flex items-start space-x-4 p-5 rounded-xl bg-gold/5 border border-gold/20 hover:bg-gold/10 transition-colors">
                  <div className="p-3 bg-gold/15 rounded-lg">
                    <Clock className="h-6 w-6 text-gold flex-shrink-0" />
                  </div>
                  <div>
                    <p className="text-trading-text-light text-sm mb-1 font-medium">{t('contactInfo.hours')}</p>
                    <p className="text-trading-text-dark text-base font-semibold">{t('contactInfo.hoursWeek')}</p>
                    <p className="text-trading-text-dark text-base font-semibold">{t('contactInfo.hoursSat')}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-2 border-gold/30 bg-trading-bg-card shadow-lg rounded-2xl">
              <CardHeader className="p-6 bg-gradient-to-r from-gold/10 to-transparent">
                <CardTitle className="text-xl text-gold font-serif">
                  {t('help.title')}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 pt-4">
                <p className="text-trading-text-light mb-4 leading-relaxed">
                  {t('help.description')}
                </p>
                <Link href="/trading/faq">
                  <Button variant="luxuryMuted" className="w-full font-semibold">
                    {t('help.viewFaq')}
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>

          {/* Contact Form */}
          <Card className="border-2 border-gold/30 bg-trading-bg-card shadow-xl rounded-2xl min-w-0">
            <CardHeader className="p-8 bg-gradient-to-r from-gold/10 to-transparent">
              <CardTitle className="text-2xl text-gold font-serif">
                {t('form.title')}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-8 pt-6">
              {submitted ? (
                <div className="p-8 rounded-xl bg-gradient-to-br from-gold/10 to-gold/5 border-2 border-gold/30 text-center">
                  <div className="flex justify-center mb-4">
                    <div className="p-4 bg-gold/20 rounded-full">
                      <CheckCircle2 className="h-12 w-12 text-gold" />
                    </div>
                  </div>
                  <p className="text-gold text-xl font-bold mb-2 font-serif">
                    {t('form.success.title')}
                  </p>
                  <p className="text-trading-text-light">
                    {t('form.success.description')}
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div>
                    <Label htmlFor="name" className="text-trading-text-dark font-semibold mb-2 block">
                      {t('form.name')}
                    </Label>
                    <Input
                      id="name"
                      name="name"
                      type="text"
                      required
                      value={formData.name}
                      onChange={handleChange}
                      className="bg-trading-bg-card border-2 border-gold/20 text-trading-text-dark focus:border-gold focus:ring-gold/20 mt-2"
                      placeholder={t('form.namePlaceholder')}
                    />
                  </div>

                  <div>
                    <Label htmlFor="email" className="text-trading-text-dark font-semibold mb-2 block">
                      {t('form.email')}
                    </Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      required
                      value={formData.email}
                      onChange={handleChange}
                      className="bg-trading-bg-card border-2 border-gold/20 text-trading-text-dark focus:border-gold focus:ring-gold/20 mt-2"
                      placeholder={t('form.emailPlaceholder')}
                    />
                  </div>

                  <div>
                    <Label htmlFor="phone" className="text-trading-text-dark font-semibold mb-2 block">
                      {t('form.phone')}
                    </Label>
                    <PhoneField
                      countryCode={phoneCountry}
                      onCountryCodeChange={setPhoneCountry}
                      number={formData.phone}
                      onNumberChange={(value) =>
                        setFormData((prev) => ({ ...prev, phone: value }))
                      }
                      codeLabel={t('form.phoneCode')}
                      numberPlaceholder={t('form.phonePlaceholder')}
                    />
                  </div>

                  <div>
                    <Label htmlFor="subject" className="text-trading-text-dark font-semibold mb-2 block">
                      {t('form.subject')}
                    </Label>
                    <Input
                      id="subject"
                      name="subject"
                      type="text"
                      required
                      value={formData.subject}
                      onChange={handleChange}
                      className="bg-trading-bg-card border-2 border-gold/20 text-trading-text-dark focus:border-gold focus:ring-gold/20 mt-2"
                      placeholder={t('form.subjectPlaceholder')}
                    />
                  </div>

                  <div>
                    <Label htmlFor="message" className="text-trading-text-dark font-semibold mb-2 block">
                      {t('form.message')}
                    </Label>
                    <Textarea
                      id="message"
                      name="message"
                      required
                      value={formData.message}
                      onChange={handleChange}
                      className="bg-trading-bg-card border-2 border-gold/20 text-trading-text-dark focus:border-gold focus:ring-gold/20 mt-2 min-h-[150px] resize-none"
                      placeholder={t('form.messagePlaceholder')}
                    />
                  </div>

                  {/* Captcha */}
                  <div className="space-y-2">
                    <Label className="text-trading-text-dark font-semibold mb-2 block">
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
                    variant="luxury"
                    className="w-full font-semibold py-6 text-lg h-auto"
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
          <Card className="border-gold/20 bg-trading-bg-card shadow-lg rounded-xl">
            <CardContent className="p-6 text-center">
              <div className="p-4 bg-gold/10 rounded-full w-fit mx-auto mb-4">
                <Mail className="h-8 w-8 text-gold" />
              </div>
              <h3 className="text-lg font-bold text-gold mb-2 font-serif">{t('features.quickResponse.title')}</h3>
              <p className="text-trading-text-light text-sm">
                {t('features.quickResponse.description')}
              </p>
            </CardContent>
          </Card>
          <Card className="border-gold/20 bg-trading-bg-card shadow-lg rounded-xl">
            <CardContent className="p-6 text-center">
              <div className="p-4 bg-gold/10 rounded-full w-fit mx-auto mb-4">
                <Phone className="h-8 w-8 text-gold" />
              </div>
              <h3 className="text-lg font-bold text-gold mb-2 font-serif">{t('features.directSupport.title')}</h3>
              <p className="text-trading-text-light text-sm">
                {t('features.directSupport.description')}
              </p>
            </CardContent>
          </Card>
          <Card className="border-gold/20 bg-trading-bg-card shadow-lg rounded-xl">
            <CardContent className="p-6 text-center">
              <div className="p-4 bg-gold/10 rounded-full w-fit mx-auto mb-4">
                <Clock className="h-8 w-8 text-gold" />
              </div>
              <h3 className="text-lg font-bold text-gold mb-2 font-serif">{t('features.availability.title')}</h3>
              <p className="text-trading-text-light text-sm">
                {t('features.availability.description')}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
