"use client"

import { useState } from "react"
import { HtmlEditor } from "./HtmlEditor"

const LANGS = [
  { id: "fr", label: "FR" },
  { id: "en", label: "EN" },
  { id: "ar", label: "AR" },
] as const

type Lang = (typeof LANGS)[number]["id"]

export function AnnounceHtmlFields({
  values,
}: {
  values: {
    htmlFr?: string
    htmlEn?: string
    htmlAr?: string
  }
}) {
  const [lang, setLang] = useState<Lang>("fr")

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-500">Publicité complète (HTML)</p>
        <div className="flex gap-1">
          {LANGS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLang(item.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                lang === item.id ? "bg-[#fd5300] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-slate-400">
        Tout le bandeau s’édite ici : texte, image, bouton, mise en page. Utilisez le bouton image ou collez du HTML.
      </p>

      <div className={lang === "fr" ? "block" : "hidden"}>
        <HtmlEditor
          name="htmlFr"
          label="Publicité FR"
          defaultValue={values.htmlFr}
          placeholder="Toute la publicité…"
          tall
        />
      </div>
      <div className={lang === "en" ? "block" : "hidden"}>
        <HtmlEditor name="htmlEn" label="Publicité EN" defaultValue={values.htmlEn} tall />
      </div>
      <div className={lang === "ar" ? "block" : "hidden"} dir="rtl">
        <HtmlEditor name="htmlAr" label="Publicité AR" defaultValue={values.htmlAr} dir="rtl" tall />
      </div>
    </div>
  )
}
