import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { updateSettings } from "@/app/actions/settings"
import { BusinessUnit } from "@prisma/client"
import { AlertCircle, CheckCircle2 } from "lucide-react"

export function SMTPSettings({ data }: { data: any }) {
  async function save(formData: FormData) {
    "use server"
    const smtpConfig = {
      provider: String(formData.get("provider") || "smtp"),
      host: String(formData.get("host") || "").trim(),
      port: parseInt(String(formData.get("port") || "587")),
      secure: formData.get("secure") === "on",
      user: String(formData.get("user") || "").trim(),
      pass: String(formData.get("pass") || "").trim(),
      fromEmail: String(formData.get("fromEmail") || "").trim(),
      fromName: String(formData.get("fromName") || "").trim(),
    }
    
    const payload = {
      ...data,
      smtp: smtpConfig,
    }
    await updateSettings(BusinessUnit.AMEN, payload)
  }

  const smtp = data.smtp || {}
  const isConfigured = smtp.host && smtp.user && smtp.pass

  return (
    <Card className="border-amen-gray-dark dark:border-slate-700 bg-amen-bg-card dark:bg-slate-800">
      <CardHeader>
        <CardTitle className="text-amen-text-dark dark:text-slate-100 flex items-center gap-2">
          Configuration SMTP
          {isConfigured ? (
            <CheckCircle2 className="h-5 w-5 text-green-500" />
          ) : (
            <AlertCircle className="h-5 w-5 text-orange-500" />
          )}
        </CardTitle>
        <p className="text-sm text-amen-text-light dark:text-slate-400 mt-2">
          Configurez les paramètres SMTP pour l&apos;envoi d&apos;emails. Les mots de passe sont stockés de manière sécurisée.
        </p>
      </CardHeader>
      <CardContent>
        <form action={save} className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">
                Serveur SMTP (Host)
              </label>
              <input
                name="host"
                type="text"
                defaultValue={smtp.host || "smtp.mail.ovh.net"}
                placeholder="smtp.mail.ovh.net"
                className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 placeholder:text-amen-text-soft dark:placeholder:text-slate-500 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">
                Port
              </label>
              <input
                name="port"
                type="number"
                defaultValue={smtp.port || 587}
                placeholder="587"
                className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 placeholder:text-amen-text-soft dark:placeholder:text-slate-500 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
              />
              <p className="text-xs text-amen-text-light dark:text-slate-400">
                Ports courants : 587 (TLS), 465 (SSL), 25 (non sécurisé)
              </p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">
                Utilisateur / Email
              </label>
              <input
                name="user"
                type="email"
                defaultValue={smtp.user || "contact@amenglobal.tn"}
                placeholder="contact@amenglobal.tn"
                className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 placeholder:text-amen-text-soft dark:placeholder:text-slate-500 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">
                Mot de passe
              </label>
              <input
                name="pass"
                type="password"
                defaultValue={smtp.pass || ""}
                placeholder="••••••••"
                className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 placeholder:text-amen-text-soft dark:placeholder:text-slate-500 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">
                Email expéditeur
              </label>
              <input
                name="fromEmail"
                type="email"
                defaultValue={smtp.fromEmail || "contact@amenglobal.tn"}
                placeholder="contact@amenglobal.tn"
                className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 placeholder:text-amen-text-soft dark:placeholder:text-slate-500 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">
                Nom expéditeur
              </label>
              <input
                name="fromName"
                type="text"
                defaultValue={smtp.fromName || "Amen Global Assistance"}
                placeholder="Amen Global Assistance"
                className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 placeholder:text-amen-text-soft dark:placeholder:text-slate-500 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  name="secure"
                  type="checkbox"
                  defaultChecked={
                    smtp.secure !== undefined
                      ? smtp.secure
                      : (smtp.port || 587) === 465
                  }
                  className="w-4 h-4 rounded border-amen-gray-dark dark:border-slate-600 text-amen-primary focus:ring-amen-primary"
                />
                <span className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">
                  Connexion sécurisée (SSL/TLS)
                </span>
              </label>
              <p className="text-xs text-amen-text-light dark:text-slate-400 ml-6">
                Activez cette option uniquement pour le port 465 (SSL).
                Pour OVH en port 587 (TLS recommandé), laissez cette case décochée.
              </p>
            </div>
          </div>

          {isConfigured && (
            <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
              <p className="text-sm text-green-800 dark:text-green-300">
                ✓ Configuration SMTP active. Les emails seront envoyés via ce serveur.
              </p>
            </div>
          )}

          <div className="flex justify-end">
            <Button type="submit" className="bg-amen-primary hover:bg-amen-primary-dark text-white">
              Enregistrer la configuration SMTP
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
