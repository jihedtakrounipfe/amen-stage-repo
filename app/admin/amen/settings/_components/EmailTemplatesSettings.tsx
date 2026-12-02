"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { locales, localeNames } from "@/i18n/config"
import { Globe } from "lucide-react"
import { EmailTemplateForm } from "./EmailTemplateForm"

type Locale = "fr" | "en" | "ar"

export function EmailTemplatesSettings({ data }: { data: any }) {
  const [selectedLocale, setSelectedLocale] = useState<Locale>("fr")
  const [selectedTemplate, setSelectedTemplate] = useState<string>("welcome")
  
  const templates = data.emailTemplates || {}
  const localeTemplates = templates[selectedLocale] || {}
  const currentTemplate = localeTemplates[selectedTemplate] || { subject: "", body: "" }

  const templateTypes = [
    { id: "welcome", label: "Email de bienvenue", description: "Envoyé lors de la création d'un compte" },
    { id: "dossier_created", label: "Dossier créé", description: "Envoyé lors de la création d'un dossier" },
    { id: "dossier_updated", label: "Dossier mis à jour", description: "Envoyé lors d'une mise à jour importante" },
    { id: "step_completed", label: "Étape complétée", description: "Envoyé lorsqu'une étape du workflow est complétée" },
    { id: "document_shared", label: "Document partagé", description: "Envoyé lorsqu'un document est partagé" },
    { id: "invoice_ready", label: "Facture prête", description: "Envoyé lorsqu'une facture est disponible" },
  ]

  return (
    <div className="space-y-6">
      <Card className="border-amen-gray-dark dark:border-slate-700 bg-amen-bg-card dark:bg-slate-800">
        <CardHeader>
          <CardTitle className="text-amen-text-dark dark:text-slate-100 flex items-center gap-2">
            <Globe className="h-5 w-5" />
            Templates emails multilingues
          </CardTitle>
          <p className="text-sm text-amen-text-light dark:text-slate-400 mt-2">
            Configurez les templates d&apos;emails pour chaque langue. Utilisez les variables comme {"{"}clientName{"}"}, {"{"}dossierId{"}"}, etc.
          </p>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            {/* Sélection de la langue */}
            <div>
              <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100 mb-2 block">
                Langue
              </label>
              <div className="flex gap-2">
                {locales.map((locale) => (
                  <button
                    key={locale}
                    type="button"
                    onClick={() => setSelectedLocale(locale)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      selectedLocale === locale
                        ? "bg-amen-primary text-white"
                        : "bg-amen-bg-soft dark:bg-slate-700 text-amen-text-dark dark:text-slate-100 hover:bg-amen-primary/10"
                    }`}
                  >
                    {localeNames[locale]}
                  </button>
                ))}
              </div>
            </div>

            {/* Sélection du type de template */}
            <div>
              <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100 mb-2 block">
                Type de template
              </label>
              <select
                value={selectedTemplate}
                onChange={(e) => setSelectedTemplate(e.target.value)}
                className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
              >
                {templateTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.label} - {type.description}
                  </option>
                ))}
              </select>
            </div>

            {/* Formulaire d'édition du template */}
            <EmailTemplateForm
              locale={selectedLocale}
              templateId={selectedTemplate}
              currentTemplate={currentTemplate}
            />

            {/* Liste des templates existants */}
            <div className="mt-6 pt-6 border-t border-amen-gray-dark dark:border-slate-700">
              <h3 className="text-sm font-semibold text-amen-text-dark dark:text-slate-100 mb-3">
                Templates configurés pour {localeNames[selectedLocale]}
              </h3>
              <div className="grid gap-2 md:grid-cols-2">
                {templateTypes.map((type) => {
                  const template = localeTemplates[type.id]
                  return (
                    <div
                      key={type.id}
                      className={`p-3 rounded-lg border ${
                        template
                          ? "border-green-200 dark:border-green-800 bg-green-50/30 dark:bg-green-900/10"
                          : "border-amen-gray-dark dark:border-slate-700 bg-amen-bg-soft dark:bg-slate-700/50"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-medium text-amen-text-dark dark:text-slate-100">
                            {type.label}
                          </div>
                          <div className="text-xs text-amen-text-light dark:text-slate-400">
                            {type.description}
                          </div>
                        </div>
                        {template ? (
                          <span className="text-xs text-green-600 dark:text-green-400">✓ Configuré</span>
                        ) : (
                          <span className="text-xs text-amen-text-soft dark:text-slate-500">Non configuré</span>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
