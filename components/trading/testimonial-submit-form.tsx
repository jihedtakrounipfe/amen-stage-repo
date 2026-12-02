"use client"

import { useState, useTransition } from "react"
import { useTranslations } from "next-intl"
import { submitPublicTestimonial } from "@/app/actions/testimonial"
import { RatingStars } from "@/components/trading/rating-stars"

export function TestimonialSubmitForm() {
  const t = useTranslations("trading.testimonials")
  const [pending, startTransition] = useTransition()
  const [author, setAuthor] = useState("")
  const [role, setRole] = useState("")
  const [text, setText] = useState("")
  const [rating, setRating] = useState(5)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const result = await submitPublicTestimonial({ author, role, text, rating })
      if (!result.success) {
        if (result.error === "NAME_REQUIRED") setError(t("nameRequired"))
        else if (result.error === "TEXT_REQUIRED") setError(t("textRequired"))
        else setError(t("error"))
        return
      }
      setDone(true)
      setAuthor("")
      setRole("")
      setText("")
      setRating(5)
    })
  }

  if (done) {
    return (
      <div className="mx-auto mt-12 max-w-2xl rounded-2xl border border-gold/30 bg-trading-bg-card p-8 text-center shadow-luxe">
        <p className="text-lg text-trading-text-dark">{t("success")}</p>
        <button
          type="button"
          onClick={() => setDone(false)}
          className="mt-4 text-sm font-medium text-gold hover:underline"
        >
          {t("submitButton")}
        </button>
      </div>
    )
  }

  return (
    <div className="mx-auto mt-14 max-w-2xl rounded-2xl border border-hairline bg-trading-bg-card p-6 shadow-luxe md:p-8">
      <h3 className="text-center font-serif text-2xl font-semibold text-gold md:text-3xl">
        {t("submitTitle")}
      </h3>
      <p className="mt-2 text-center text-sm text-trading-text-light">{t("submitSubtitle")}</p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-trading-text-dark">
            {t("nameLabel")} *
          </label>
          <input
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            required
            maxLength={80}
            className="h-11 w-full rounded-lg border border-hairline bg-trading-bg px-3 text-sm text-trading-text-dark outline-none transition-colors focus:border-[var(--trading-crimson)]"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-trading-text-dark">
            {t("roleLabel")}
          </label>
          <input
            value={role}
            onChange={(e) => setRole(e.target.value)}
            maxLength={80}
            className="h-11 w-full rounded-lg border border-hairline bg-trading-bg px-3 text-sm text-trading-text-dark outline-none transition-colors focus:border-[var(--trading-crimson)]"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-trading-text-dark">
            {t("ratingLabel")}
          </label>
          <RatingStars value={rating} onChange={setRating} />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-trading-text-dark">
            {t("textLabel")} *
          </label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            required
            minLength={10}
            maxLength={1000}
            rows={4}
            className="w-full rounded-lg border border-hairline bg-trading-bg px-3 py-2 text-sm text-trading-text-dark outline-none transition-colors focus:border-[var(--trading-crimson)]"
          />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={pending}
          className="btn-luxury w-full rounded-lg px-4 py-3 text-sm font-semibold transition disabled:opacity-50"
        >
          {pending ? "..." : t("submitButton")}
        </button>
      </form>
    </div>
  )
}
