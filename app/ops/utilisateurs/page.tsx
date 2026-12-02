import { canOpenPage } from "@/lib/ops/pages"
import { IfPage } from "@/app/ops/_components/if-page"
import { guardPage } from "@/lib/ops/guard"
import { SearchSelect } from "@/app/ops/_components/search-select"
import { ACTIVITIES } from "@/lib/ops/activities"
import { CUSTOMER_TYPES, customerType } from "@/lib/ops/customer-types"
import { PlaceFields } from "../_components/place-select"
import { headers } from "next/headers"
import { prisma } from "@/lib/prisma"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing } from "@/lib/ops/queries"
import { OpsMissing } from "../_components/shell"
import { Field, FieldGrid, OpsForm, fieldClass } from "../_components/form"
import { OpsDrawer } from "../_components/drawer"
import { OpsDataTable } from "../_components/data-table"
import { OpsAvatar, OpsBadge, OpsLinkButton, OpsPageHeader, OpsPanel, OpsStatStrip, OpsTabs } from "../_components/ui"
import { OpsRowActions, OpsDangerSubmit } from "../_components/row-actions"
import { OPS_PERMISSIONS, OPS_ROLE_TEMPLATES, SENSITIVE_KEYS } from "@/lib/ops/permission-catalog"
import {
  createLocationAction,
  createOpsUserAction,
  createZoneAction,
  deleteOpsUserAction,
  setUserRolesAction,
  setUserLocationsAction,
  setUserActivitiesAction,
  updateLocationAction,
  updateOpsUserAction,
  setUserPasswordAction,
  addUserGrantAction,
  removeUserGrantAction,
  zoneAssignAction,
  setUserCategoriesAction,
  zoneUnassignAction,
} from "@/app/actions/ops"


export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await guardPage("/utilisateurs")
  const ctx = await getOpsContext()
  if (!ctx.canUsers) return <p className="text-sm text-slate-600">Réservé à la gestion des utilisateurs.</p>
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  const sp = await searchParams
  const tab = sp.vue === "voitures" ? "voitures" : sp.vue === "zones" ? "zones" : "comptes"
  try {
    const [rawUsers, roles, vans, zones, links, places, access] = await Promise.all([
      prisma.user.findMany({
        where: { role: { in: ["ADMIN", "AGENT"] } },
        select: { id: true, name: true, email: true, role: true, createdAt: true, password: true, accounts: { select: { provider: true } }, userRoles: { include: { role: true } } },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      prisma.role.findMany({ where: { key: { startsWith: "ops-" } }, select: { id: true, name: true, key: true }, orderBy: { name: "asc" } }),
      prisma.opsLocation.findMany({ where: { kind: "VAN" }, orderBy: { name: "asc" } }),
      prisma.opsZone.findMany({ orderBy: [{ city: "asc" }, { name: "asc" }], include: { _count: { select: { customers: true } } } }),
      prisma.opsSellerZone.findMany({ include: { zone: true } }),
      prisma.opsLocation.findMany({ where: { active: true }, orderBy: [{ kind: "asc" }, { name: "asc" }], select: { id: true, name: true, kind: true, plate: true, sellerUserId: true } }),
      prisma.opsUserLocation.findMany({ select: { userId: true, locationId: true } }).catch(() => [] as Array<{ userId: string; locationId: string }>),
    ])
    const [categoryLinks, zoneHistory] = await Promise.all([
      prisma.opsUserCategory.findMany().catch(() => [] as Array<{ userId: string; category: string }>),
      prisma.opsZoneHistory.findMany({ orderBy: { at: "desc" }, take: 60 }).catch(() => [] as Array<{ id: string; userId: string; zoneId: string; action: string; byUserId: string | null; at: Date }>),
    ])
    const categoriesOf = (userId: string) => categoryLinks.filter((row) => row.userId === userId).map((row) => row.category)
    const activityLinks = await prisma.opsUserActivity.findMany({ select: { userId: true, activity: true } }).catch(() => [] as Array<{ userId: string; activity: string }>)
    // Droits particuliers en cours ou à venir, et ceux terminés depuis moins de 60 jours (historique).
    const grants = await prisma.opsUserGrant
      .findMany({ where: { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date(Date.now() - 60 * 86_400_000) } }] }, orderBy: { createdAt: "desc" } })
      .catch(() => [] as Array<{ id: string; userId: string; key: string; effect: string; startsAt: Date; expiresAt: Date | null; reason: string | null; grantedByUserId: string; createdAt: Date }>)
    const grantsOf = (userId: string) => grants.filter((row) => row.userId === userId)
    const permLabel = (key: string) => OPS_PERMISSIONS.find((item) => item.key === key)?.label ?? key
    const activitiesOf = (userId: string) => activityLinks.filter((row) => row.userId === userId).map((row) => row.activity as string)
    const accessOf = (userId: string) => access.filter((row) => row.userId === userId).map((row) => row.locationId)
    const placeKind: Record<string, string> = { DEPOT: "Dépôts", SHOP: "Magasins", VAN: "Voitures" }
    // Le mot de passe (haché) ne quitte jamais le serveur : seulement « en a un » et « Google lié ».
    const users = rawUsers.map(({ password, accounts, ...user }) => ({
      ...user,
      hasPassword: Boolean(password),
      google: accounts.some((account) => account.provider === "google"),
    }))
    const userName = new Map(users.map((user) => [user.id, user.name || user.email]))
    // Droits déjà donnés par ses rôles (pour signaler une exception inutile).
    const roleKeysOf = (userId: string) => new Set(users.find((user) => user.id === userId)?.userRoles.flatMap((link) => OPS_ROLE_TEMPLATES[(link.role.key || "").replace(/^ops-/, "")]?.keys ?? []) ?? [])
    const roleHint = (key: string | null) => OPS_ROLE_TEMPLATES[(key || "").replace(/^ops-/, "")]?.description ?? "Rôle personnalisé (Rôles & droits)."
    const roleForm = (row: (typeof users)[number]) => (
      <OpsForm action={setUserRolesAction} submit="Enregistrer le rôle" resetOnSuccess={false}>
        <input type="hidden" name="userId" value={row.id} />
        <p className="text-sm font-semibold text-slate-900">Rôle : ce qu’il voit et ce qu’il fait</p>
        <p className="text-xs leading-5 text-slate-500">
          Choisissez en général <b>un seul rôle</b>. Pour un cas particulier (un droit en plus ou en moins pour cette personne seulement), utilisez les exceptions plus bas dans « Modifier ».
          {row.role === "ADMIN" ? " Ce compte est en accès Direction : il a déjà tous les droits." : ""}
        </p>
        <ul className="space-y-2">
          {roles.map((role) => (
            <li key={role.id}>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl p-3 text-sm ring-1 ring-inset ring-slate-200 has-[:checked]:bg-violet-50 has-[:checked]:ring-2 has-[:checked]:ring-violet-500">
                <input type="checkbox" name="roleId" value={role.id} defaultChecked={row.userRoles.some((link) => link.roleId === role.id)} className="mt-0.5 h-4 w-4 accent-violet-600" />
                <span>
                  <span className="block font-semibold text-slate-900">{role.name}</span>
                  <span className="block text-xs leading-5 text-slate-500">{roleHint(role.key)}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </OpsForm>
    )
    const vanOf = (userId: string) => vans.find((van) => van.sellerUserId === userId && van.active)
    const zonesOf = (userId: string) => links.filter((link) => link.userId === userId)
    const tabHref = (value: string) => `${href("/utilisateurs")}${value === "comptes" ? "" : `?vue=${value}`}`

    const userSelect = (name: string, defaultValue = "") => (
      <select name={name} defaultValue={defaultValue} className={fieldClass}>
        <option value="">Personne</option>
        {users.map((user) => (
          <option key={user.id} value={user.id}>
            {user.name || user.email}
          </option>
        ))}
      </select>
    )

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="users"
          eyebrow="Administration"
          title="Utilisateurs"
          description="Comptes de l’équipe, voiture confiée à chaque vendeur et zones qu’il couvre."
          actions={
            <>
              <IfPage path="/reglages"><OpsLinkButton href={href("/reglages")}>Rôles & droits</OpsLinkButton></IfPage>
              {tab === "comptes" ? (
                <OpsDrawer label="Nouvel utilisateur" title="Nouvel utilisateur" description="Le compte se connecte avec cet e-mail et ce mot de passe.">
                  <OpsForm action={createOpsUserAction} submit="Créer le compte" pendingLabel="Création…">
                    <FieldGrid>
                      <Field label="Nom">
                        <input name="name" className={fieldClass} />
                      </Field>
                      <Field label="E-mail">
                        <input name="email" type="email" required className={fieldClass} />
                      </Field>
                      <Field label="Mot de passe" hint="6 caractères minimum. Vide = connexion avec Google uniquement (même adresse)">
                        <input name="password" type="password" minLength={6} autoComplete="new-password" className={fieldClass} />
                      </Field>
                      <Field label="Accès" hint="« Selon son rôle » pour toute l’équipe. « Direction » ouvre tout, sans rôle.">
                        <select name="legacyRole" className={fieldClass}>
                          <option value="AGENT">Selon son rôle (recommandé)</option>
                          <option value="ADMIN">Direction : tous les droits</option>
                        </select>
                      </Field>
                    </FieldGrid>
                    <fieldset>
                      <legend className="text-[13px] font-medium text-slate-700">Rôle : ce qu’il voit et ce qu’il fait</legend>
                      <div className="mt-2 space-y-2">
                        {roles.map((role) => (
                          <label key={role.id} className="flex cursor-pointer items-start gap-3 rounded-xl p-3 text-sm ring-1 ring-inset ring-slate-200 has-[:checked]:bg-violet-50 has-[:checked]:ring-2 has-[:checked]:ring-violet-500">
                            <input type="radio" name="roleId" value={role.id} className="mt-0.5 h-4 w-4 accent-violet-600" />
                            <span>
                              <span className="block font-semibold text-slate-900">{role.name}</span>
                              <span className="block text-xs leading-5 text-slate-500">{roleHint(role.key)}</span>
                            </span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  </OpsForm>
                </OpsDrawer>
              ) : null}
              {tab === "voitures" ? (
                <OpsDrawer label="Nouvelle voiture" title="Nouvelle voiture de tournée">
                  <OpsForm action={createLocationAction} submit="Créer la voiture">
                    <input type="hidden" name="kind" value="VAN" />
                    <FieldGrid>
                      <Field label="Nom">
                        <input name="name" required className={fieldClass} placeholder="Voiture 3" />
                      </Field>
                      <Field label="Immatriculation">
                        <input name="plate" className={fieldClass} placeholder="123 TU 4567" />
                      </Field>
                    </FieldGrid>
                    <Field label="Vendeur">{userSelect("sellerUserId")}</Field>
                  </OpsForm>
                </OpsDrawer>
              ) : null}
              {tab === "zones" ? (
                <>
                  <OpsDrawer label="Affecter une zone" variant="secondary" title="Affecter une zone à un vendeur" description="Le vendeur voit les clients de ses zones.">
                    <OpsForm action={zoneAssignAction} submit="Affecter">
                      <Field label="Vendeur">
                        <SearchSelect name="userId" options={users.map((user) => ({ value: user.id, label: `${user.name || user.email}` }))} required />
                      </Field>
                      <Field label="Zone">
                        <select name="zoneId" className={fieldClass}>
                          {zones.map((zone) => (
                            <option key={zone.id} value={zone.id}>
                              {[zone.governorate, zone.delegation || zone.city, zone.name].filter(Boolean).join(" › ")}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </OpsForm>
                  </OpsDrawer>
                  <OpsDrawer label="Nouveau secteur" title="Nouveau secteur" description="Gouvernorat → délégation → secteur : le vendeur filtre ses clients ainsi sur le terrain.">
                    <OpsForm action={createZoneAction} submit="Créer le secteur">
                      <FieldGrid>
                        <PlaceFields required />
                        <Field label="Ville / localité">
                          <input name="city" required className={fieldClass} placeholder="Tozeur" />
                        </Field>
                        <Field label="Nom du secteur">
                          <input name="name" required className={fieldClass} placeholder="Secteur 1" />
                        </Field>
                      </FieldGrid>
                    </OpsForm>
                  </OpsDrawer>
                </>
              ) : null}
            </>
          }
        />

        <OpsStatStrip
          items={[
            { label: "Comptes", value: String(users.length), hint: `${users.filter((user) => user.role === "ADMIN").length} direction`, icon: "users", tone: "violet" },
            { label: "Voitures", value: String(vans.filter((van) => van.active).length), hint: `${vans.filter((van) => van.active && !van.sellerUserId).length} sans vendeur`, icon: "truck", tone: "sky" },
            { label: "Zones", value: String(zones.length), hint: `${links.length} affectation(s)`, icon: "pin", tone: "emerald" },
            { label: "Profils de droits", value: String(roles.length), icon: "check", tone: "amber", href: canOpenPage(ctx, "/reglages") ? href("/reglages") : undefined },
          ]}
        />

        <OpsTabs
          tabs={[
            { href: tabHref("comptes"), label: "Comptes", active: tab === "comptes", count: users.length },
            { href: tabHref("voitures"), label: "Voitures", active: tab === "voitures", count: vans.length },
            { href: tabHref("zones"), label: "Zones", active: tab === "zones", count: zones.length },
          ]}
        />

        {tab === "comptes" ? (
          <OpsDataTable
            title="Comptes"
            empty="Aucun utilisateur."
            rows={users}
            search={(row) => `${row.name || ""} ${row.email} ${row.userRoles.map((link) => link.role.name).join(" ")}`}
            columns={[
              {
                key: "user",
                header: "Utilisateur",
                cell: (row) => (
                  <span className="flex items-center gap-2.5">
                    <OpsAvatar name={row.name || row.email} size="sm" />
                    <span>
                      <span className="block font-semibold text-slate-900">{row.name || "Sans nom"}</span>
                      <span className="block text-xs text-slate-500">{row.email}</span>
                      <span className="mt-0.5 flex flex-wrap gap-1 text-[10px] font-semibold">
                        {row.hasPassword ? <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">Mot de passe</span> : null}
                        {row.google ? <span className="rounded bg-sky-50 px-1.5 py-0.5 text-sky-700">Google</span> : null}
                        {!row.hasPassword && !row.google ? <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-700">Google seulement</span> : null}
                      </span>
                    </span>
                  </span>
                ),
              },
              {
                key: "roles",
                header: "Droits",
                cell: (row) => (
                  <div className="flex flex-wrap gap-1">
                    {row.role === "ADMIN" ? <OpsBadge tone="accent">Direction</OpsBadge> : null}
                    {row.userRoles.map((link) => (
                      <OpsBadge key={link.roleId}>{link.role.name}</OpsBadge>
                    ))}
                    {row.role !== "ADMIN" && row.userRoles.length === 0 ? <span className="text-xs font-semibold text-rose-600">Aucun rôle : il ne voit rien</span> : null}
                    {grantsOf(row.id).some((grant) => grant.startsAt <= new Date() && (!grant.expiresAt || grant.expiresAt > new Date())) ? <OpsBadge tone="warn">Exception(s)</OpsBadge> : null}
                  </div>
                ),
              },
              {
                key: "field",
                header: "Terrain",
                cell: (row) => {
                  const van = vanOf(row.id)
                  const z = zonesOf(row.id)
                  return (
                    <div className="text-xs text-slate-600">
                      <p>{van ? `${van.name}${van.plate ? ` · ${van.plate}` : ""}` : "Sans voiture"}</p>
                      <p className="text-slate-400">{z.length ? z.map((link) => link.zone.city).join(", ") : "Aucune zone"}</p>
                      <p className="text-slate-400">
                        {accessOf(row.id).length
                          ? `Stock : ${places.filter((place) => accessOf(row.id).includes(place.id)).map((place) => place.name).join(", ")}`
                          : "Stock : dépôts + sa voiture"}
                      </p>
                      <p className="text-slate-400">
                        {activitiesOf(row.id).length
                          ? `Activités : ${activitiesOf(row.id).map((value) => ACTIVITIES.find((item) => item.value === value)?.short || value).join(", ")}`
                          : "Toutes les activités"}
                      </p>
                    </div>
                  )
                },
              },
              {
                key: "actions",
                header: "",
                className: "text-right",
                cell: (row) => (
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    <OpsDrawer label="Rôle" variant="primary" size="sm" icon="none" title={`Rôle de ${row.name || row.email}`} description="Le rôle décide des pages, des boutons et des chiffres qu’il voit.">
                      {roleForm(row)}
                    </OpsDrawer>
                    <OpsRowActions
                      editTitle={`Modifier ${row.name || row.email}`}
                      editContent={
                        <div className="space-y-8">
                          <OpsForm action={updateOpsUserAction} submit="Enregistrer le compte">
                            <input type="hidden" name="id" value={row.id} />
                            <FieldGrid>
                              <Field label="Nom">
                                <input name="name" defaultValue={row.name || ""} className={fieldClass} />
                              </Field>
                              <Field label="E-mail">
                                <input name="email" type="email" defaultValue={row.email} required className={fieldClass} />
                              </Field>
                              <Field label="Accès" hint="« Selon son rôle » pour toute l’équipe. « Direction » ouvre tout, sans rôle.">
                                <select name="legacyRole" defaultValue={row.role} className={fieldClass}>
                                  <option value="AGENT">Selon son rôle (recommandé)</option>
                                  <option value="ADMIN">Direction : tous les droits</option>
                                </select>
                              </Field>
                            </FieldGrid>
                          </OpsForm>
                          <div className="border-t border-slate-100 pt-6">{roleForm(row)}</div>
                          <div className="border-t border-slate-100 pt-6">
                            <p className="mb-1 text-sm font-semibold text-slate-900">Mot de passe</p>
                            <p className="mb-3 text-xs text-slate-500">
                              {row.hasPassword ? "Remplace le mot de passe actuel." : "Ce compte n’a pas de mot de passe : il se connecte avec Google."}
                              {" "}La connexion Google reste possible avec l’adresse {row.email}.
                            </p>
                            {row.role === "ADMIN" && ctx.role !== "ADMIN" ? (
                              <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">Seule la Direction peut changer le mot de passe d’un compte Direction.</p>
                            ) : (
                              <OpsForm action={setUserPasswordAction} submit={row.hasPassword ? "Changer le mot de passe" : "Créer un mot de passe"}>
                                <input type="hidden" name="id" value={row.id} />
                                <FieldGrid>
                                  <Field label="Nouveau mot de passe" hint="8 caractères minimum">
                                    <input name="newPassword" type="password" required minLength={8} autoComplete="new-password" className={fieldClass} />
                                  </Field>
                                  <Field label="Confirmer">
                                    <input name="confirmPassword" type="password" required minLength={8} autoComplete="new-password" className={fieldClass} />
                                  </Field>
                                </FieldGrid>
                              </OpsForm>
                            )}
                          </div>
                          <div className="border-t border-slate-100 pt-6">
                            <p className="mb-1 text-sm font-semibold text-slate-900">Exceptions pour cette personne (facultatif)</p>
                            <div className="mb-3 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">
                              <p>Le <b>rôle</b> ci-dessus donne ses droits à tout le monde de la même façon. Une <b>exception</b> change un seul droit pour cette personne, sans toucher au rôle :</p>
                              <ul className="mt-1 list-disc pl-4">
                                <li><b>Donner en plus</b> : ex. ce vendeur peut « Charger sa voiture lui-même » pendant un mois.</li>
                                <li><b>Retirer</b> : ex. plus de « Vente à crédit » pendant une vérification. Un retrait l’emporte sur le rôle, même pour la Direction.</li>
                              </ul>
                            </div>
                            {grantsOf(row.id).length ? (
                              <ul className="mb-3 space-y-1.5">
                                {grantsOf(row.id).map((grant) => {
                                  const live = grant.startsAt <= new Date() && (!grant.expiresAt || grant.expiresAt > new Date())
                                  return (
                                    <li key={grant.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs ring-1 ring-inset ${live ? (grant.effect === "DENY" ? "bg-rose-50 ring-rose-200" : "bg-emerald-50 ring-emerald-200") : "bg-slate-50 text-slate-400 ring-slate-200"}`}>
                                      <span>
                                        <span className="font-semibold">{grant.effect === "DENY" ? "Retiré" : "Accordé"} : {permLabel(grant.key)}</span>
                                        {" · "}
                                        {grant.expiresAt ? (live ? `jusqu’au ${grant.expiresAt.toLocaleDateString("fr-FR")}` : `terminé le ${grant.expiresAt.toLocaleDateString("fr-FR")}`) : "jusqu’à nouvel ordre"}
                                        {grant.reason ? ` · ${grant.reason}` : ""}
                                        {" · par "}
                                        {userName.get(grant.grantedByUserId) || "—"}
                                      </span>
                                      {live ? <OpsDangerSubmit action={removeUserGrantAction} id={grant.id} label="Terminer" confirm="Terminer ce droit particulier maintenant ?" /> : null}
                                    </li>
                                  )
                                })}
                              </ul>
                            ) : null}
                            <OpsForm action={addUserGrantAction} submit="Ajouter l’exception">
                              <input type="hidden" name="userId" value={row.id} />
                              <FieldGrid>
                                <Field label="Je veux">
                                  <select name="effect" className={fieldClass} defaultValue="GRANT">
                                    <option value="GRANT">➕ Donner en plus</option>
                                    <option value="DENY">➖ Retirer (même si le rôle le donne)</option>
                                  </select>
                                </Field>
                                <Field label="Droit">
                                  <select name="key" required className={fieldClass} defaultValue="">
                                    <option value="" disabled>
                                      Choisir…
                                    </option>
                                    {[...new Set(OPS_PERMISSIONS.map((item) => item.group))].map((group) => (
                                      <optgroup key={group} label={group}>
                                        {OPS_PERMISSIONS.filter((item) => item.group === group && (item.key !== "amen:ops:partnership" || ctx.canPartnership)).map((item) => (
                                          <option key={item.key} value={item.key}>
                                            {SENSITIVE_KEYS.includes(item.key) ? "⚠ " : ""}
                                            {item.key === "amen:ops:access" ? "Accès à l’application (suspendre le compte)" : item.label}
                                            {roleKeysOf(row.id).has(item.key) ? " · déjà dans son rôle" : ""}
                                          </option>
                                        ))}
                                      </optgroup>
                                    ))}
                                  </select>
                                </Field>
                                <Field label="Jusqu’au (inclus)" hint="Vide = jusqu’à nouvel ordre">
                                  <input name="until" type="date" className={fieldClass} />
                                </Field>
                                <Field label="Motif" hint="Gardé dans le journal">
                                  <input name="reason" required maxLength={191} className={fieldClass} placeholder="Remplacement, congé, vérification de caisse…" />
                                </Field>
                              </FieldGrid>
                            </OpsForm>
                          </div>
                          <div className="border-t border-slate-100 pt-6">
                            <OpsForm action={setUserActivitiesAction} submit="Enregistrer les activités" resetOnSuccess={false}>
                              <input type="hidden" name="userId" value={row.id} />
                              <p className="text-[13px] font-medium text-slate-700">Activités</p>
                              <p className="text-xs leading-5 text-slate-500">
                                Rien de coché : toutes les activités. Cochez pour limiter ses articles (Vendre, chargement, stock) et ses chiffres.
                              </p>
                              <ul className="grid gap-2 sm:grid-cols-2">
                                {ACTIVITIES.map((item) => (
                                  <li key={item.value}>
                                    <label className="flex cursor-pointer items-center gap-2.5 rounded-xl p-2.5 text-sm ring-1 ring-inset ring-slate-200 has-[:checked]:bg-violet-50 has-[:checked]:ring-violet-300">
                                      <input
                                        type="checkbox"
                                        name="activity"
                                        value={item.value}
                                        defaultChecked={activitiesOf(row.id).includes(item.value)}
                                        className="h-4 w-4 accent-violet-600"
                                      />
                                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: item.color }} />
                                      {item.label}
                                    </label>
                                  </li>
                                ))}
                              </ul>
                            </OpsForm>
                          </div>
                          <div className="border-t border-slate-100 pt-6">
                            <OpsForm action={setUserLocationsAction} submit="Enregistrer les emplacements" resetOnSuccess={false}>
                              <input type="hidden" name="userId" value={row.id} />
                              <p className="text-[13px] font-medium text-slate-700">Emplacements de stock</p>
                              <p className="text-xs leading-5 text-slate-500">
                                Pour les comptes sans le droit « Tout le stock ». Rien de coché : tous les dépôts et magasins, plus la voiture
                                dont il est le vendeur. Cochez des dépôts pour le limiter à ceux-là.
                              </p>
                              {(["DEPOT", "SHOP", "VAN"] as const).map((kind) =>
                                places.some((place) => place.kind === kind) ? (
                                  <div key={kind} className="space-y-1.5">
                                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{placeKind[kind]}</p>
                                    <ul className="grid gap-2 sm:grid-cols-2">
                                      {places
                                        .filter((place) => place.kind === kind)
                                        .map((place) => (
                                          <li key={place.id}>
                                            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl p-2.5 text-sm ring-1 ring-inset ring-slate-200 has-[:checked]:bg-violet-50 has-[:checked]:ring-violet-300">
                                              <input
                                                type="checkbox"
                                                name="locationId"
                                                value={place.id}
                                                defaultChecked={accessOf(row.id).includes(place.id)}
                                                className="h-4 w-4 accent-violet-600"
                                              />
                                              <span className="min-w-0">
                                                <span className="block truncate">{place.name}</span>
                                                {place.kind === "VAN" ? (
                                                  <span className="block truncate text-xs text-slate-400">
                                                    {place.plate ? `${place.plate} · ` : ""}
                                                    {place.sellerUserId === row.id ? "sa voiture" : place.sellerUserId ? `vendeur : ${userName.get(place.sellerUserId) || "—"}` : "sans vendeur"}
                                                  </span>
                                                ) : null}
                                              </span>
                                            </label>
                                          </li>
                                        ))}
                                    </ul>
                                  </div>
                                ) : null,
                              )}
                            </OpsForm>
                          </div>
                        </div>
                      }
                      dangerAction={
                        row.id === ctx.userId ? null : <OpsDangerSubmit action={deleteOpsUserAction} id={row.id} label="Supprimer" confirm={`Supprimer le compte ${row.email} ?`} />
                      }
                    />
                  </div>
                ),
              },
            ]}
          />
        ) : null}

        {tab === "voitures" ? (
          <OpsDataTable
            title="Voitures de tournée"
            description="Chaque voiture est un stock à part. Le vendeur rattaché vend depuis sa voiture."
            empty="Aucune voiture. Utilisez « Nouvelle voiture »."
            rows={vans}
            searchable={false}
            columns={[
              {
                key: "van",
                header: "Voiture",
                cell: (van) => (
                  <div>
                    <p className="font-semibold text-slate-900">{van.name}</p>
                    <p className="text-xs text-slate-500">{van.plate || "Sans immatriculation"}</p>
                  </div>
                ),
              },
              { key: "seller", header: "Vendeur", cell: (van) => (van.sellerUserId ? userName.get(van.sellerUserId) || "—" : <span className="text-amber-700">Non attribuée</span>) },
              { key: "km", header: "Kilométrage", className: "text-right tabular-nums", cell: (van) => (van.odometerKm != null ? `${van.odometerKm.toLocaleString("fr-FR")} km` : "—") },
              { key: "state", header: "État", cell: (van) => <OpsBadge tone={van.active ? "good" : "neutral"}>{van.active ? "Active" : "Inactive"}</OpsBadge> },
              {
                key: "actions",
                header: "",
                className: "text-right",
                cell: (van) => (
                  <div className="flex justify-end">
                    <OpsRowActions
                      editTitle={`Modifier ${van.name}`}
                      editContent={
                        <OpsForm action={updateLocationAction} submit="Enregistrer">
                          <input type="hidden" name="id" value={van.id} />
                          <input type="hidden" name="address" value={van.address || ""} />
                          <input type="hidden" name="lat" value={van.lat ?? ""} />
                          <input type="hidden" name="lng" value={van.lng ?? ""} />
                          <FieldGrid>
                            <Field label="Nom">
                              <input name="name" defaultValue={van.name} className={fieldClass} />
                            </Field>
                            <Field label="Immatriculation">
                              <input name="plate" defaultValue={van.plate || ""} className={fieldClass} />
                            </Field>
                            <Field label="Kilométrage">
                              <input name="odometerKm" type="number" defaultValue={van.odometerKm ?? ""} className={fieldClass} />
                            </Field>
                            <Field label="Vendeur">{userSelect("sellerUserId", van.sellerUserId || "")}</Field>
                          </FieldGrid>
                        </OpsForm>
                      }
                    />
                  </div>
                ),
              },
            ]}
          />
        ) : null}

        {tab === "zones" ? (
          <OpsPanel
            title="Catégories de clients par vendeur"
            description="Un vendeur voit les clients de ses zones dans les catégories cochées (aucune cochée = toutes). Les clients qui lui sont attribués sur leur fiche restent toujours visibles."
            icon="users"
            tone="violet"
          >
            <ul className="divide-y divide-slate-100">
              {users
                .filter((user) => links.some((link) => link.userId === user.id) || categoriesOf(user.id).length)
                .map((user) => {
                  const mine = categoriesOf(user.id)
                  return (
                    <li key={user.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-slate-900">{user.name || user.email}</span>
                        <span className="mt-0.5 flex flex-wrap gap-1">
                          {mine.length ? mine.map((value) => <OpsBadge key={value} tone="info">{customerType(value).plural}</OpsBadge>) : <OpsBadge tone="neutral">Toutes les catégories</OpsBadge>}
                        </span>
                      </span>
                      <OpsDrawer label="Modifier" variant="secondary" size="sm" icon="edit" title={`Catégories · ${user.name || user.email}`} description="Cochez les types de clients que ce vendeur peut servir dans ses zones. Rien de coché = tous.">
                        <OpsForm action={setUserCategoriesAction} submit="Enregistrer" resetOnSuccess={false}>
                          <input type="hidden" name="userId" value={user.id} />
                          <div className="grid gap-2 sm:grid-cols-2">
                            {CUSTOMER_TYPES.map((item) => (
                              <label key={item.value} className="flex cursor-pointer items-center gap-2.5 rounded-xl p-2.5 text-sm ring-1 ring-inset ring-slate-200 has-[:checked]:bg-violet-50 has-[:checked]:ring-violet-400">
                                <input type="checkbox" name="category" value={item.value} defaultChecked={mine.includes(item.value)} className="h-4 w-4 accent-violet-600" />
                                <span className="h-2.5 w-2.5 rounded-full" style={{ background: item.color }} />
                                {item.label}
                              </label>
                            ))}
                          </div>
                        </OpsForm>
                      </OpsDrawer>
                    </li>
                  )
                })}
              {!links.length ? <li className="py-3 text-sm text-slate-500">Affectez d’abord des zones aux vendeurs.</li> : null}
            </ul>
          </OpsPanel>
        ) : null}

        {tab === "zones" ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {zones.length === 0 ? (
              <OpsPanel title="Aucune zone" description="Créez des zones (ville + secteur) puis affectez-les aux vendeurs.">
                <p className="text-sm text-slate-500">Utilisez « Nouveau secteur ».</p>
              </OpsPanel>
            ) : null}
            {zones.map((zone) => {
              const sellers = links.filter((link) => link.zoneId === zone.id)
              return (
                <OpsPanel key={zone.id} title={[zone.governorate, zone.delegation || zone.city, zone.name].filter(Boolean).join(" › ")} description={`${zone._count.customers} client(s)`} icon="pin" tone="emerald">
                  {sellers.length === 0 ? (
                    <p className="text-sm text-amber-700">Aucun vendeur sur cette zone.</p>
                  ) : (
                    <ul className="space-y-2">
                      {sellers.map((link) => (
                        <li key={link.userId} className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 text-sm font-medium text-slate-900">
                            <OpsAvatar name={userName.get(link.userId) || "V"} size="sm" />
                            {userName.get(link.userId) || "Vendeur"}
                          </span>
                          <OpsDangerSubmit action={zoneUnassignAction} id={`${link.userId}:${link.zoneId}`} label="Retirer" confirm="Retirer ce vendeur de la zone ?" />
                        </li>
                      ))}
                    </ul>
                  )}
                </OpsPanel>
              )
            })}
          </div>
        ) : null}

        {tab === "zones" ? (
          <OpsPanel title="Historique des secteurs" description="Qui a reçu ou perdu quelle zone, quand, et décidé par qui (60 derniers changements)." icon="calendar" tone="slate">
            {zoneHistory.length ? (
              <ul className="divide-y divide-slate-100 text-sm">
                {zoneHistory.map((row) => {
                  const zone = zones.find((item) => item.id === row.zoneId)
                  return (
                    <li key={row.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                      <span className="w-36 shrink-0 tabular-nums text-slate-500">
                        {row.at.toLocaleString("fr-FR", { timeZone: "Africa/Tunis", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </span>
                      <OpsBadge tone={row.action === "ASSIGN" ? "good" : "warn"}>{row.action === "ASSIGN" ? "Reçoit" : "Perd"}</OpsBadge>
                      <span className="font-semibold text-slate-900">{userName.get(row.userId) || "Vendeur"}</span>
                      <span className="text-slate-600">{zone ? [zone.governorate, zone.delegation || zone.city, zone.name].filter(Boolean).join(" › ") : "zone supprimée"}</span>
                      {row.byUserId ? <span className="text-xs text-slate-400">par {userName.get(row.byUserId) || "—"}</span> : null}
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">Aucun changement enregistré pour l’instant.</p>
            )}
          </OpsPanel>
        ) : null}
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
