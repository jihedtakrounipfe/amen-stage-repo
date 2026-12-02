import { canOpenPage } from "@/lib/ops/pages"
import { IfPage } from "@/app/ops/_components/if-page"
import { guardPage } from "@/lib/ops/guard"
import { headers } from "next/headers"
import { prisma } from "@/lib/prisma"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { OPS_ROLE_TEMPLATES } from "@/lib/ops/permission-catalog"
import { isOpsSchemaMissing } from "@/lib/ops/queries"
import { OpsMissing } from "../_components/shell"
import { Field, OpsForm, fieldClass } from "../_components/form"
import { OpsDrawer } from "../_components/drawer"
import { RolePermissionEditor } from "../_components/role-editor"
import { OpsCard, OpsLinkButton, OpsPageHeader, OpsStatStrip } from "../_components/ui"
import {
  assignUserRoleAction,
  createCustomRoleAction,
  deleteRoleAction,
  renameRoleAction,
  roleTemplateAction,
  saveRolePermissionsAction,
} from "@/app/actions/ops"

export default async function SettingsPage() {
  await guardPage("/reglages")
  const ctx = await getOpsContext()
  if (!ctx.canSettings) return <p className="text-sm text-slate-600">Réservé au paramétrage des droits.</p>
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  try {
    const [users, roles, allOpsRoles] = await Promise.all([
      prisma.user.findMany({
        where: { role: { in: ["ADMIN", "AGENT"] } },
        select: { id: true, name: true, email: true },
        take: 200,
      }),
      prisma.role.findMany({
        where: { OR: [{ key: { startsWith: "ops-" } }, { businessUnit: "AMEN" }] },
        include: { permissions: { include: { permission: true } }, users: true },
        orderBy: { name: "asc" },
      }),
      prisma.role.findMany({ where: { key: { startsWith: "ops-" } }, select: { id: true, name: true, key: true } }),
    ])
    const opsRoles = roles.filter(
      (role) => role.key.startsWith("ops-") || role.permissions.some((item) => item.permission.key.startsWith("amen:ops:")),
    )
    const userOptions = users.map((user) => (
      <option key={user.id} value={user.id}>
        {user.name || user.email}
      </option>
    ))
    const roleOptions = allOpsRoles.map((role) => (
      <option key={role.id} value={role.id}>
        {role.name}
      </option>
    ))

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="check"
          eyebrow="Administration"
          title="Rôles & droits"
          description="Chaque profil regroupe des droits (vendre, voir la marge nette, gérer le stock…). Un utilisateur peut porter plusieurs profils."
          actions={
            <>
              <IfPage path="/utilisateurs"><OpsLinkButton href={href("/utilisateurs")}>Utilisateurs</OpsLinkButton></IfPage>
              <OpsDrawer label="Attribuer un profil" variant="secondary" title="Attribuer ou retirer un profil">
                <OpsForm action={assignUserRoleAction} submit="Attribuer">
                  <Field label="Utilisateur">
                    <select name="userId" className={fieldClass}>
                      {userOptions}
                    </select>
                  </Field>
                  <Field label="Profil">
                    <select name="roleId" className={fieldClass}>
                      {roleOptions}
                    </select>
                  </Field>
                </OpsForm>
                <div className="mt-8 border-t border-slate-100 pt-6">
                  <OpsForm action={assignUserRoleAction} submit="Retirer le profil" tone="danger">
                    <input type="hidden" name="remove" value="1" />
                    <Field label="Utilisateur">
                      <select name="userId" className={fieldClass}>
                        {userOptions}
                      </select>
                    </Field>
                    <Field label="Profil à retirer">
                      <select name="roleId" className={fieldClass}>
                        {roleOptions}
                      </select>
                    </Field>
                  </OpsForm>
                </div>
              </OpsDrawer>
              <OpsDrawer label="Nouveau profil" title="Nouveau profil de droits" description="Partez d’un modèle prêt à l’emploi ou d’un profil vide.">
                <div className="space-y-3">
                  {Object.entries(OPS_ROLE_TEMPLATES).map(([key, template]) => (
                    <div key={key} className="rounded-xl bg-slate-50 p-3">
                      <p className="font-semibold text-slate-900">{template.name}</p>
                      <p className="mt-0.5 text-xs leading-5 text-slate-500">{template.description}</p>
                      <p className="mt-1 text-[11px] font-medium text-violet-700">{template.keys.length} droits</p>
                    </div>
                  ))}
                </div>
                <div className="mt-5">
                  <OpsForm action={roleTemplateAction} submit="Installer le modèle" pendingLabel="Installation…">
                    <Field label="Modèle">
                      <select name="template" className={fieldClass}>
                        {Object.entries(OPS_ROLE_TEMPLATES).map(([key, template]) => (
                          <option key={key} value={key}>
                            {template.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Attribuer à">
                      <select name="userId" className={fieldClass}>
                        <option value="">Personne pour l’instant</option>
                        {userOptions}
                      </select>
                    </Field>
                  </OpsForm>
                </div>
                <div className="mt-8 border-t border-slate-100 pt-6">
                  <OpsForm action={createCustomRoleAction} submit="Créer un profil vide" tone="neutral" pendingLabel="Création…">
                    <Field label="Nom du profil" hint="Ex. Responsable zone Gafsa, Magasinier…">
                      <input name="name" required className={fieldClass} />
                    </Field>
                  </OpsForm>
                </div>
              </OpsDrawer>
            </>
          }
        />

        <OpsStatStrip
          items={[
            { label: "Profils", value: String(opsRoles.length), icon: "check", tone: "violet" },
            { label: "Utilisateurs", value: String(users.length), icon: "users", tone: "sky", href: canOpenPage(ctx, "/utilisateurs") ? href("/utilisateurs") : undefined },
            { label: "Modèles prêts", value: String(Object.keys(OPS_ROLE_TEMPLATES).length), icon: "sparkles", tone: "emerald" },
          ]}
        />

        {opsRoles.length === 0 ? (
          <OpsCard className="px-5 py-12 text-center text-sm text-slate-500">Aucun profil. Installez un modèle avec « Nouveau profil ».</OpsCard>
        ) : (
          <section className="space-y-4">
            {opsRoles.map((role) => {
              const template = Object.values(OPS_ROLE_TEMPLATES).find((item) => item.name === role.name)
              return (
                <RolePermissionEditor
                  key={role.id}
                  roleId={role.id}
                  roleName={role.name}
                  roleDescription={template?.description}
                  userCount={role.users.length}
                  selectedKeys={role.permissions.map((item) => item.permission.key)}
                  action={saveRolePermissionsAction}
                  renameAction={renameRoleAction}
                  deleteAction={deleteRoleAction}
                />
              )
            })}
          </section>
        )}
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
