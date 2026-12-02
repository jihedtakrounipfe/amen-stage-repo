"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { CheckCircle2, Loader2, Truck } from "lucide-react"
import { Turnstile, type TurnstileHandle } from "@/components/trading/turnstile"
import { getTurnstileSiteKey } from "@/lib/turnstile-config"
import { formatShopPrice, pickShopText } from "@/lib/amen-shop-catalog"
import { fetchShopCartProducts } from "@/lib/shop-cart-api"
import { useShopCart } from "./cart-context"

const emptyForm = {
  name: "",
  phone: "",
  email: "",
  city: "",
  address: "",
  notes: "",
}

export function ShopCartOrderForm({
  locale = "fr",
  currencyLabel,
  defaults,
}: {
  locale?: string
  currencyLabel: string
  defaults?: { name?: string; email?: string; phone?: string | null }
}) {
  const t = useTranslations("gros.order")
  const tCart = useTranslations("gros.cart")
  const { lines, clearCart } = useShopCart()
  const turnstileRef = useRef<TurnstileHandle>(null)
  const [formData, setFormData] = useState({
    ...emptyForm,
    name: defaults?.name || "",
    email: defaults?.email || "",
    phone: defaults?.phone || "",
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [siteKey, setSiteKey] = useState<string | null>(null)
  const [productMap, setProductMap] = useState<Record<string, Awaited<ReturnType<typeof fetchShopCartProducts>>[string]>>({})

  useEffect(() => {
    if (!defaults) return
    setFormData((prev) => ({
      ...prev,
      name: prev.name || defaults.name || "",
      email: prev.email || defaults.email || "",
      phone: prev.phone || defaults.phone || "",
    }))
  }, [defaults])

  useEffect(() => {
    setSiteKey(getTurnstileSiteKey(window.location.hostname) ?? null)
  }, [])

  useEffect(() => {
    if (!lines.length) {
      setProductMap({})
      return
    }
    let cancelled = false
    fetchShopCartProducts(lines.map((line) => line.productId)).then((map) => {
      if (!cancelled) setProductMap(map)
    })
    return () => {
      cancelled = true
    }
  }, [lines])

  const resolvedLines = useMemo(
    () =>
      lines
        .map((line) => {
          const product = productMap[line.productId]
          if (!product || product.channel !== "retail") return null
          const name = pickShopText(product.name, locale)
          const unitPrice = formatShopPrice(product.priceTnd, locale)
          const lineTotal = formatShopPrice(product.priceTnd * line.quantity, locale)
          return {
            id: product.id,
            name,
            quantity: line.quantity,
            unitPrice,
            lineTotal,
            priceTnd: product.priceTnd,
          }
        })
        .filter((line): line is NonNullable<typeof line> => Boolean(line)),
    [lines, locale, productMap],
  )

  const totalTnd = resolvedLines.reduce((sum, line) => sum + line.priceTnd * line.quantity, 0)
  const totalFormatted = formatShopPrice(totalTnd, locale)

  const update = (key: keyof typeof emptyForm) => (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => setFormData((prev) => ({ ...prev, [key]: event.target.value }))

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setFormError(null)

    if (!resolvedLines.length) {
      setFormError(tCart("empty"))
      return
    }

    const turnstileToken = turnstileRef.current?.getToken()
    if (!turnstileToken) {
      setFormError(t("captchaRequired"))
      return
    }

    setIsSubmitting(true)
    try {
      const productSummary = resolvedLines
        .map((line) =>
          t("messageLine", {
            product: line.name,
            id: line.id,
            quantity: String(line.quantity),
            price: line.unitPrice,
            total: line.lineTotal,
            currency: currencyLabel,
          }),
        )
        .join("\n")

      const messageLines = [
        productSummary,
        t("messageTotal", { price: totalFormatted, currency: currencyLabel }),
        t("messagePayment"),
        t("messageCity", { city: formData.city.trim() }),
        t("messageAddress", { address: formData.address.trim() }),
        formData.notes.trim() ? t("messageNotes", { notes: formData.notes.trim() }) : "",
      ].filter(Boolean)

      const productNames = resolvedLines.map((line) => line.name).join(", ")
      const totalQty = resolvedLines.reduce((sum, line) => sum + line.quantity, 0)

      const productItems = resolvedLines.map((line) => ({
        productId: line.id,
        quantity: line.quantity,
        name: line.name,
      }))
      const productIds = resolvedLines.map((line) => line.id)

      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: formData.name.trim(),
          email: formData.email.trim(),
          phone: formData.phone.trim(),
          subject: t("subjectCart"),
          message: messageLines.join("\n"),
          product: productNames,
          productId: productIds.length === 1 ? productIds[0] : undefined,
          productIds,
          productItems,
          quantity: String(totalQty),
          country: formData.city.trim(),
          turnstileToken,
          businessUnit: "AMEN",
          source: "amen_shop",
          orderType: "retail",
          paymentMethod: "cash_on_delivery",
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

      clearCart()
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
      <div className="shop-card p-6 text-center md:p-8">
        <CheckCircle2 className="mx-auto h-10 w-10 text-[color:var(--brand)]" />
        <p className="mt-4 text-xl font-semibold">{t("successTitle")}</p>
        <p className="mt-2 text-sm leading-relaxed text-[color:var(--muted)]">{t("successText")}</p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="shop-card p-5 md:p-6">
      <h2 className="text-lg font-semibold">{t("title")}</h2>
      <p className="mt-1 text-sm text-[color:var(--muted)]">{t("lead")}</p>

      <div className="shop-order-payment mt-5 flex items-start gap-3 rounded-xl border border-[color:var(--line)] bg-[color:var(--surface-alt)] px-4 py-3">
        <Truck className="mt-0.5 h-5 w-5 shrink-0 text-[color:var(--brand)]" />
        <div>
          <p className="text-sm font-semibold text-[color:var(--ink)]">{t("paymentTitle")}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-[color:var(--muted)]">{t("paymentText")}</p>
        </div>
      </div>

      <div className="mt-5 space-y-4">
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
            <span className="shop-label">{t("phone")}</span>
            <input
              required
              type="tel"
              value={formData.phone}
              onChange={update("phone")}
              placeholder={t("phonePlaceholder")}
              className="shop-field"
            />
          </label>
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
        </div>

        <label className="block">
          <span className="shop-label">{t("city")}</span>
          <input
            required
            value={formData.city}
            onChange={update("city")}
            placeholder={t("cityPlaceholder")}
            className="shop-field"
          />
        </label>

        <label className="block">
          <span className="shop-label">{t("address")}</span>
          <input
            required
            value={formData.address}
            onChange={update("address")}
            placeholder={t("addressPlaceholder")}
            className="shop-field"
          />
        </label>

        <label className="block">
          <span className="shop-label">{t("notes")}</span>
          <textarea
            rows={3}
            value={formData.notes}
            onChange={update("notes")}
            placeholder={t("notesPlaceholder")}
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
          disabled={isSubmitting || !siteKey || !resolvedLines.length}
          className="shop-btn-accent mt-5 w-full disabled:opacity-60"
        >
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {isSubmitting ? t("sending") : t("submit")}
        </button>
        <p className="mt-3 text-xs text-[color:var(--muted)]">{t("privacy")}</p>
      </div>
    </form>
  )
}
