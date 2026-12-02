"use client"

import { useSearchParams, useRouter } from "next/navigation"
import Link from "next/link"

type Tab = "general" | "smtp" | "email-templates"

export function SettingsTabs({ activeTab }: { activeTab: Tab }) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const tabs: { id: Tab; label: string }[] = [
    { id: "general", label: "Informations générales" },
    { id: "smtp", label: "Configuration SMTP" },
    { id: "email-templates", label: "Templates emails multilingues" },
  ]

  return (
    <div className="flex gap-2 border-b border-amen-gray-dark dark:border-slate-700">
      {tabs.map((tab) => {
        const params = new URLSearchParams(searchParams.toString())
        params.set("tab", tab.id)
        const href = `/admin/amen/settings?${params.toString()}`
        
        return (
          <Link
            key={tab.id}
            href={href}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.id
                ? "border-amen-primary text-amen-primary"
                : "border-transparent text-amen-text-light dark:text-slate-400 hover:border-amen-primary hover:text-amen-primary"
            }`}
          >
            {tab.label}
          </Link>
        )
      })}
    </div>
  )
}
