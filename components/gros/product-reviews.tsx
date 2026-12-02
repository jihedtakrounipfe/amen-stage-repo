"use client"

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { Turnstile, type TurnstileHandle } from "@/components/trading/turnstile"
import { getTurnstileSiteKey } from "@/lib/turnstile-config"
import { ShopRatingStars } from "./shop-rating-stars"

export type ShopProductReviewItem = {
  id: string
  author: string
  rating: number
  text: string
  createdAt: string
}

export function ShopProductReviews({
  productId,
  reviews,
  average,
  count,
}: {
  productId: string
  reviews: ShopProductReviewItem[]
  average: number
  count: number
}) {
  const t = useTranslations("gros.reviews")
  const turnstileRef = useRef<TurnstileHandle>(null)
  const [siteKey, setSiteKey] = useState<string | null>(null)
  const [author, setAuthor] = useState("")
  const [text, setText] = useState("")
  const [rating, setRating] = useState(5)
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle")
  const [errorKey, setErrorKey] = useState<string | null>(null)

  useEffect(() => {
    setSiteKey(getTurnstileSiteKey(window.location.hostname) ?? null)
  }, [])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setStatus("loading")
    setErrorKey(null)

    const turnstileToken = turnstileRef.current?.getToken() ?? ""
    if (siteKey && !turnstileToken) {
      setStatus("error")
      setErrorKey("captchaRequired")
      return
    }

    try {
      const res = await fetch("/api/shop/reviews", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          productId,
          author,
          text,
          rating,
          turnstileToken,
        }),
      })
      const data = (await res.json()) as { ok?: boolean; error?: string }
      if (!res.ok || !data.ok) {
        setStatus("error")
        const key =
          data.error === "NAME_REQUIRED"
            ? "nameRequired"
            : data.error === "TEXT_REQUIRED"
              ? "textRequired"
              : data.error === "CAPTCHA_REQUIRED"
                ? "captchaRequired"
                : data.error === "CAPTCHA_FAILED"
                  ? "captchaFailed"
                  : "submitFailed"
        setErrorKey(key)
        turnstileRef.current?.reset()
        return
      }
      setStatus("success")
      setAuthor("")
      setText("")
      setRating(5)
      turnstileRef.current?.reset()
      window.location.reload()
    } catch {
      setStatus("error")
      setErrorKey("submitFailed")
      turnstileRef.current?.reset()
    }
  }

  const displayAverage = count > 0 ? (average).toFixed(1).replace(".0", "") : null

  return (
    <div className="mt-12 border-t border-[color:var(--line)] pt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-semibold">{t("title")}</h2>
        {count > 0 ? (
          <div className="flex items-center gap-2 text-sm text-[color:var(--muted)]">
            <ShopRatingStars value={Math.round(average)} readOnly size="sm" />
            <span>
              {displayAverage} · {t("count", { count })}
            </span>
          </div>
        ) : null}
      </div>

      {reviews.length ? (
        <ul className="mt-6 space-y-4">
          {reviews.map((review) => (
            <li key={review.id} className="shop-card p-4 md:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[color:var(--ink)]">{review.author}</p>
                <ShopRatingStars value={review.rating} readOnly size="sm" />
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[color:var(--muted)]">{review.text}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-[color:var(--muted)]">{t("empty")}</p>
      )}

      <form onSubmit={handleSubmit} className="shop-card mt-6 p-4 md:p-5">
        <h3 className="text-sm font-semibold text-[color:var(--ink)]">{t("formTitle")}</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-1">
            <span className="shop-label">{t("author")}</span>
            <input
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              className="shop-field mt-1"
              required
              maxLength={80}
            />
          </label>
          <div className="sm:col-span-1">
            <span className="shop-label">{t("rating")}</span>
            <div className="mt-2">
              <ShopRatingStars value={rating} onChange={setRating} />
            </div>
          </div>
          <label className="block sm:col-span-2">
            <span className="shop-label">{t("comment")}</span>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="shop-field mt-1 min-h-[6rem]"
              required
              minLength={8}
              maxLength={1200}
              placeholder={t("commentPlaceholder")}
            />
          </label>
        </div>
        {siteKey ? (
          <div className="mt-4">
            <Turnstile
              ref={turnstileRef}
              siteKey={siteKey}
              onVerify={() => setErrorKey(null)}
            />
          </div>
        ) : null}
        {status === "success" ? (
          <p className="mt-3 text-sm text-[color:var(--brand)]">{t("success")}</p>
        ) : null}
        {status === "error" && errorKey ? (
          <p className="mt-3 text-sm text-red-600">{t(errorKey as "submitFailed")}</p>
        ) : null}
        <button type="submit" disabled={status === "loading"} className="shop-btn-accent mt-4">
          {status === "loading" ? t("submitting") : t("submit")}
        </button>
      </form>
    </div>
  )
}
