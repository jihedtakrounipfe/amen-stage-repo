import { guardPage } from "@/lib/ops/guard"
import { getOpsContext } from "@/lib/ops/context"
import { prisma } from "@/lib/prisma"
import { changeOwnPasswordAction } from "@/app/actions/ops"
import { Field, FieldGrid, OpsForm, fieldClass } from "../_components/form"
import { OpsPageHeader, OpsPanel } from "../_components/ui"

/** Mon compte : changer son mot de passe, voir si la connexion Google est possible. */
export default async function AccountPage() {
  await guardPage("/compte")
  const ctx = await getOpsContext()
  const user = await prisma.user.findUnique({
    where: { id: ctx.userId },
    select: { email: true, name: true, password: true, accounts: { select: { provider: true } } },
  })
  if (!user) return <p className="text-sm text-slate-600">Compte introuvable.</p>
  const hasPassword = Boolean(user.password)
  const google = user.accounts.some((account) => account.provider === "google")

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <OpsPageHeader icon="users" eyebrow="Mon compte" title={user.name || user.email} description={user.email} />

      <OpsPanel
        title={hasPassword ? "Changer mon mot de passe" : "Créer un mot de passe"}
        description={hasPassword ? "Saisissez votre mot de passe actuel, puis le nouveau deux fois." : "Vous vous connectez avec Google. Un mot de passe permet aussi de vous connecter sans Google."}
      >
        <OpsForm action={changeOwnPasswordAction} submit="Enregistrer le mot de passe">
          {hasPassword ? (
            <Field label="Mot de passe actuel">
              <input name="currentPassword" type="password" required autoComplete="current-password" className={fieldClass} />
            </Field>
          ) : null}
          <FieldGrid>
            <Field label="Nouveau mot de passe" hint="8 caractères minimum">
              <input name="newPassword" type="password" required minLength={8} autoComplete="new-password" className={fieldClass} />
            </Field>
            <Field label="Confirmer">
              <input name="confirmPassword" type="password" required minLength={8} autoComplete="new-password" className={fieldClass} />
            </Field>
          </FieldGrid>
        </OpsForm>
      </OpsPanel>

      <OpsPanel title="Connexion avec Google" description="Sur la page de connexion, « Continuer avec Google » ouvre votre compte si l’adresse Google est la même.">
        <p className="text-sm text-slate-700">
          {google ? (
            <>Votre compte Google est déjà lié.</>
          ) : (
            <>
              Utilisez le compte Google <b>{user.email}</b>. Une autre adresse Google sera refusée : demandez alors à l’administrateur de changer l’e-mail de votre compte.
            </>
          )}
        </p>
      </OpsPanel>
    </div>
  )
}
