"use client"

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react"
import { Turnstile, type TurnstileHandle } from "@/components/trading/turnstile"
import { getTurnstileSiteKey } from "@/lib/turnstile-config"

const INCOTERMS = [
  { value: "EXW", labelKey: "incotermExw" },
  { value: "FOB", labelKey: "incotermFob" },
  { value: "CIF", labelKey: "incotermCif" },
  { value: "DAP", labelKey: "incotermDap" },
] as const

type ShopCategoryOption = { slug: string; label: string }

type LockedProduct = {
  id: string
  name: string
  categoryLabel: string
  categorySlug: string
}

const emptyForm = {
  name: "",
  company: "",
  email: "",
  phone: "",
  category: "",
  product: "",
  productId: "",
  quantity: "",
  deadline: "",
  destination: "",
  incoterm: "",
  message: "",
}

export function ShopRequestForm({
  categories,
  defaultCategory = "",
  defaultProduct = "",
  defaultProductId = "",
  lockedProduct,
  customerDefaults,
}: {
  categories: ShopCategoryOption[]
  defaultCategory?: string
  defaultProduct?: string
  defaultProductId?: string
  lockedProduct?: LockedProduct
  customerDefaults?: { name?: string; email?: string; phone?: string | null }
}) {
  const t = useTranslations("gros.request")
  const turnstileRef = useRef<TurnstileHandle>(null)
  const [formData, setFormData] = useState({
    ...emptyForm,
    name: customerDefaults?.name || "",
    email: customerDefaults?.email || "",
    phone: customerDefaults?.phone || "",
    category: lockedProduct?.categorySlug || defaultCategory,
    product: lockedProduct?.name || defaultProduct,
    productId: lockedProduct?.id || defaultProductId,
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [siteKey, setSiteKey] = useState<string | null>(null)

  useEffect(() => {
    setSiteKey(getTurnstileSiteKey(window.location.hostname) ?? null)
  }, [])

  useEffect(() => {
    if (!customerDefaults) return
    setFormData((prev) => ({
      ...prev,
      name: prev.name || customerDefaults.name || "",
      email: prev.email || customerDefaults.email || "",
      phone: prev.phone || customerDefaults.phone || "",
    }))
  }, [customerDefaults])

  const update = (key: keyof typeof emptyForm) => (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => setFormData((prev) => ({ ...prev, [key]: event.target.value }))

  const resetForm = () => {
    setFormData({
      ...emptyForm,
      category: lockedProduct?.categorySlug || defaultCategory,
      product: lockedProduct?.name || defaultProduct,
      productId: lockedProduct?.id || defaultProductId,
    })
  }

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
      const categoryLabel =
        lockedProduct?.categoryLabel ||
        categories.find((item) => item.slug === formData.category)?.label ||
        formData.category

      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...formData,
          category: categoryLabel,
          country: formData.destination,
          subject: formData.product || categoryLabel || "Demande Amen Shop",
          productId: formData.productId || undefined,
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

      setIsSubmitting(false)
      setSubmitted(true)
    } catch {
      turnstileRef.current?.reset()
      setFormError(t("submitFailed"))
      setIsSubmitting(false)
    }
  }

  if (submitted) {
    return (
      <div className="shop-card p-10 text-center md:p-14">
        <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-[color:var(--brand)]/12">
          <CheckCircle2 className="h-8 w-8 text-[color:var(--brand)]" />
        </span>
        <h2 className="mt-6 text-2xl">{t("successTitle")}</h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-[color:var(--muted)]">
          {t("successText")}
        </p>
        <button
          type="button"
          onClick={() => {
            resetForm()
            setSubmitted(false)
          }}
          className="shop-btn-outline mt-8"
        >
          {t("successAgain")}
        </button>
      </div>
    )
  }

  const logisticsStep = lockedProduct ? "01" : "02"
  const contactStep = lockedProduct ? "02" : "03"

  return (
    <form onSubmit={handleSubmit} className="shop-card overflow-hidden">
      {lockedProduct ? (
        <div className="border-b border-[color:var(--line)] bg-[color:var(--bg-alt)] p-6 md:p-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-[color:var(--muted)]">
            {t("productSelected")}
          </p>
          <p className="mt-2 text-lg font-semibold text-[color:var(--ink)]">{lockedProduct.name}</p>
          <p className="mt-1 text-sm text-[color:var(--muted)]">{lockedProduct.categoryLabel}</p>
          <p className="mt-2 text-xs text-[color:var(--muted)]">
            {t("productRef")}: <span className="font-mono text-[color:var(--ink-soft)]">{lockedProduct.id}</span>
          </p>
          <input type="hidden" name="productId" value={formData.productId} />
        </div>
      ) : null}

      {!lockedProduct ? (
        <Section step="01" title={t("sectionNeed")}>
          <div className="grid gap-5 md:grid-cols-2">
            <label className="md:col-span-2">
              <span className="shop-label">{t("category")}</span>
              <select value={formData.category} onChange={update("category")} className="shop-field">
                <option value="">{t("categoryAny")}</option>
                {categories.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {category.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="md:col-span-2">
              <span className="shop-label">{t("product")}</span>
              <input
                required
                value={formData.product}
                onChange={update("product")}
                className="shop-field"
                placeholder={t("productPlaceholder")}
              />
            </label>
            <label>
              <span className="shop-label">{t("quantity")}</span>
              <input
                value={formData.quantity}
                onChange={update("quantity")}
                className="shop-field"
                placeholder={t("quantityPlaceholder")}
              />
            </label>
          </div>
        </Section>
      ) : null}

      <Section step={logisticsStep} title={t("sectionLogistics")}>
        <div className="grid gap-5 md:grid-cols-3">
          {lockedProduct ? (
            <label className="md:col-span-3">
              <span className="shop-label">{t("quantity")}</span>
              <input
                required
                value={formData.quantity}
                onChange={update("quantity")}
                className="shop-field"
                placeholder={t("quantityPlaceholder")}
              />
            </label>
          ) : null}
          <label>
            <span className="shop-label">{t("destination")}</span>
            <input
              required={Boolean(lockedProduct)}
              value={formData.destination}
              onChange={update("destination")}
              className="shop-field"
              placeholder={t("destinationPlaceholder")}
            />
          </label>
          <label>
            <span className="shop-label">{t("incoterm")}</span>
            <select value={formData.incoterm} onChange={update("incoterm")} className="shop-field">
              <option value="">{t("incotermUnknown")}</option>
              {INCOTERMS.map((incoterm) => (
                <option key={incoterm.value} value={incoterm.value}>
                  {t(incoterm.labelKey)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="shop-label">{t("deadline")}</span>
            <input
              type="date"
              value={formData.deadline}
              onChange={update("deadline")}
              className="shop-field"
            />
          </label>
        </div>
      </Section>

      <Section step={contactStep} title={t("sectionContact")} last>
        <div className="grid gap-5 md:grid-cols-2">
          <label>
            <span className="shop-label">{t("name")}</span>
            <input required value={formData.name} onChange={update("name")} className="shop-field" />
          </label>
          <label>
            <span className="shop-label">{t("company")}</span>
            <input value={formData.company} onChange={update("company")} className="shop-field" />
          </label>
          <label>
            <span className="shop-label">{t("email")}</span>
            <input
              required
              type="email"
              value={formData.email}
              onChange={update("email")}
              className="shop-field"
            />
          </label>
          <label>
            <span className="shop-label">{t("phone")}</span>
            <input
              required={Boolean(lockedProduct)}
              value={formData.phone}
              onChange={update("phone")}
              className="shop-field"
            />
          </label>
          <label className="md:col-span-2">
            <span className="shop-label">
              {lockedProduct ? t("messageOptional") : t("message")}
            </span>
            <textarea
              required={!lockedProduct}
              rows={5}
              value={formData.message}
              onChange={update("message")}
              className="shop-field"
              placeholder={t("messagePlaceholder")}
            />
          </label>
        </div>
      </Section>

      <div className="border-t border-[color:var(--line)] bg-[color:var(--bg-alt)] p-6 md:p-8">
        {siteKey ? (
          <Turnstile
            ref={turnstileRef}
            siteKey={siteKey}
            onVerify={() => setFormError(null)}
            onExpire={() => undefined}
            onError={() => undefined}
          />
        ) : null}

        {formError ? <p className="mt-4 text-sm font-medium text-red-600">{formError}</p> : null}

        <div className="mt-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <button type="submit" disabled={isSubmitting} className="shop-btn disabled:opacity-60">
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowRight className="h-4 w-4" />
            )}
            {isSubmitting ? t("sending") : t("submit")}
          </button>
          <p className="text-xs leading-6 text-[color:var(--muted)]">{t("privacy")}</p>
        </div>
      </div>
    </form>
  )
}

function Section({
  step,
  title,
  children,
  last,
}: {
  step: string
  title: string
  children: React.ReactNode
  last?: boolean
}) {
  return (
    <fieldset className={`border-0 p-6 md:p-8 ${last ? "" : "border-b border-[color:var(--line)]"}`}>
      <legend className="mb-6 flex items-center gap-3">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[color:var(--bg-alt)] text-xs font-bold text-[color:var(--brand)]">
          {step}
        </span>
        <span className="text-base font-semibold text-[color:var(--ink)]">{title}</span>
      </legend>
      {children}
    </fieldset>
  )
}
