import { Button } from "@/components/ui/button"
import { saveEmailTemplateAction } from "./saveEmailTemplateAction"

export function EmailTemplateForm({
  locale,
  templateId,
  currentTemplate,
}: {
  locale: string
  templateId: string
  currentTemplate: { subject: string; body: string }
}) {
  return (
    <form action={saveEmailTemplateAction} className="space-y-4">
      <div className="space-y-2">
        <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">
          Sujet de l&apos;email
        </label>
        <input
          name="subject"
          type="text"
          defaultValue={currentTemplate.subject || ""}
          placeholder={`Ex: Bienvenue chez Amen Global Assistance`}
          className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 placeholder:text-amen-text-soft dark:placeholder:text-slate-500 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">
          Corps de l&apos;email (HTML)
        </label>
        <textarea
          name="body"
          rows={12}
          defaultValue={currentTemplate.body || ""}
          placeholder={`<h1>Bienvenue {clientName} !</h1>
<p>Votre dossier {dossierId} a été créé avec succès.</p>
<p>Merci de votre confiance.</p>`}
          className="w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 py-2 text-sm text-amen-text-dark dark:text-slate-100 placeholder:text-amen-text-soft dark:placeholder:text-slate-500 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none font-mono"
        />
        <p className="text-xs text-amen-text-light dark:text-slate-400">
          Variables disponibles : {"{"}clientName{"}"}, {"{"}dossierId{"}"}, {"{"}stepLabel{"}"}, {"{"}userEmail{"}"}, {"{"}companyName{"}"}
        </p>
      </div>

      <div className="flex justify-end">
        <Button type="submit" className="bg-amen-primary hover:bg-amen-primary-dark text-white">
          Enregistrer le template
        </Button>
      </div>
    </form>
  )
}
