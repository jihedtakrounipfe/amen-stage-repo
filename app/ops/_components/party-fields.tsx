import { FileText } from "lucide-react"
import { PARTY_DOC_KINDS, partyDocLabel } from "@/lib/ops/party-docs"
import { personName } from "@/lib/ops/tunisia"
import { Field, FieldGrid, fieldClass } from "./form"
import { PlaceFields } from "./place-select"

export type PartyDoc = { id: string; kind: string; contentType: string; createdAt: Date }

type Identity = {
  firstName?: string | null
  lastName?: string | null
  nickname?: string | null
  cin?: string | null
  rne?: string | null
  governorate?: string | null
  delegation?: string | null
  profileStatus?: string | null
}

/** Gérant, pièces d'identité, gouvernorat / délégation et dossier « à compléter ». */
export function PartyIdentityFields({
  row,
  withNickname = true,
  managerLabel = "gérant",
  showStatus = false,
}: {
  row?: Identity
  withNickname?: boolean
  managerLabel?: string
  showStatus?: boolean
}) {
  return (
    <>
      <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Identité</p>
      <FieldGrid>
        <Field label={`Nom et prénom du ${managerLabel}`}>
          <input name="managerName" defaultValue={personName(row)} className={fieldClass} autoComplete="off" />
        </Field>
        {withNickname ? (
          <Field label="Surnom sur le terrain">
            <input name="nickname" defaultValue={row?.nickname || ""} className={fieldClass} />
          </Field>
        ) : null}
        <Field label="CIN">
          <input name="cin" inputMode="numeric" maxLength={8} defaultValue={row?.cin || ""} className={fieldClass} />
        </Field>
        <Field label="N° RNE">
          <input name="rne" defaultValue={row?.rne || ""} className={fieldClass} />
        </Field>
        <PlaceFields governorate={row?.governorate} delegation={row?.delegation} />
        {showStatus ? (
          <Field label="Dossier">
            <select name="profileStatus" defaultValue={row?.profileStatus || "COMPLET"} className={fieldClass}>
              <option value="A_COMPLETER">À compléter</option>
              <option value="COMPLET">Complet (vérifié)</option>
            </select>
          </Field>
        ) : null}
      </FieldGrid>
    </>
  )
}

/** Pièces déjà reçues (ouvertes via un lien protégé) et ajout de nouvelles photos. */
export function PartyDocsFields({ docs = [], docHref }: { docs?: PartyDoc[]; docHref: (id: string) => string }) {
  return (
    <>
      <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Pièces</p>
      {docs.length ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {docs.map((doc) => (
            <a
              key={doc.id}
              href={docHref(doc.id)}
              target="_blank"
              rel="noreferrer"
              className="group relative block aspect-square overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200 hover:ring-violet-400"
            >
              {doc.contentType.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={docHref(doc.id)} alt={partyDocLabel(doc.kind)} loading="lazy" className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full items-center justify-center text-slate-400">
                  <FileText className="h-8 w-8" />
                </span>
              )}
              <span className="absolute inset-x-1 bottom-1 truncate rounded-md bg-white/90 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">
                {partyDocLabel(doc.kind)}
              </span>
            </a>
          ))}
        </div>
      ) : (
        <p className="text-sm text-slate-500">Aucune pièce pour l’instant.</p>
      )}
      <FieldGrid>
        {PARTY_DOC_KINDS.filter((kind) => kind.value !== "AUTRE").map((kind) => (
          <Field key={kind.value} label={`Ajouter : ${kind.label}`}>
            <input
              name={`photo_${kind.value}`}
              type="file"
              accept="image/*,application/pdf"
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-violet-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-violet-700"
            />
          </Field>
        ))}
      </FieldGrid>
    </>
  )
}
