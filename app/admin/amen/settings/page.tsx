import { BusinessUnit } from "@prisma/client"
import { getOrCreateSettings, updateSettings } from "@/app/actions/settings"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Suspense } from "react"
import { SettingsTabs } from "./_components/SettingsTabs"
import { GeneralSettings } from "./_components/GeneralSettings"
import { SMTPSettings } from "./_components/SMTPSettings"
import { EmailTemplatesSettings } from "./_components/EmailTemplatesSettings"

export default async function AmenSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const params = await searchParams
  const activeTab = (params.tab || "general") as "general" | "smtp" | "email-templates"
  const { settings } = await getOrCreateSettings(BusinessUnit.AMEN)
  const data = (settings.data as any) || {}

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-amen-primary to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
          Paramètres (AMEN)
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
          Configuration générale du site AMEN
        </p>
      </div>

      <Suspense fallback={<div className="h-10 bg-amen-bg-soft dark:bg-slate-700 rounded animate-pulse" />}>
        <SettingsTabs activeTab={activeTab} />
      </Suspense>

      {activeTab === "general" && <GeneralSettings data={data} />}
      {activeTab === "smtp" && <SMTPSettings data={data} />}
      {activeTab === "email-templates" && <EmailTemplatesSettings data={data} />}
    </div>
  )
}




