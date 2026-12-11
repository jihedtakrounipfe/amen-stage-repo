import { put } from "@vercel/blob"
import { prisma } from "@/lib/prisma"
import { isInlineSafeType } from "@/lib/document-download-access"

/** Pièces photographiées sur le terrain, à vérifier ensuite par l'administration. */
export const PARTY_DOC_KINDS = [
  { value: "PATENTE", label: "Patente" },
  { value: "RNE", label: "Extrait RNE" },
  { value: "CIN_RECTO", label: "CIN recto" },
  { value: "CIN_VERSO", label: "CIN verso" },
  { value: "FACADE", label: "Façade du commerce" },
  { value: "AUTRE", label: "Autre pièce" },
] as const

export type PartyDocKind = (typeof PARTY_DOC_KINDS)[number]["value"]

export function partyDocLabel(kind: string) {
  return PARTY_DOC_KINDS.find((item) => item.value === kind)?.label ?? kind
}

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024

/**
 * Enregistre les photos envoyées dans un formulaire (champs `photo_<KIND>`).
 * Les fichiers sont rangés avec un nom aléatoire et ne sont montrés qu'à travers
 * /api/ops/party-docs/<id>, réservé aux comptes autorisés.
 */
export async function savePartyPhotos(
  formData: FormData,
  owner: { customerId?: string; supplierId?: string },
  uploadedByUserId: string,
) {
  const token = process.env.BLOB_TRADING_READ_WRITE_TOKEN
  const files: Array<{ kind: string; file: File }> = []
  for (const kind of PARTY_DOC_KINDS.map((item) => item.value)) {
    for (const value of formData.getAll(`photo_${kind}`)) {
      if (value instanceof File && value.size > 0) files.push({ kind, file: value })
    }
  }
  if (!files.length) return 0
  if (!token) throw new Error("Stockage des photos non configuré (BLOB_TRADING_READ_WRITE_TOKEN)")
  const folder = owner.customerId ? `OPS_KYC/clients/${owner.customerId}` : `OPS_KYC/fournisseurs/${owner.supplierId}`
  let saved = 0
  for (const { kind, file } of files.slice(0, 12)) {
    if (!isInlineSafeType(file.type)) throw new Error("Seules les photos et les PDF sont acceptés")
    if (file.size > MAX_PHOTO_BYTES) throw new Error("Photo trop lourde (5 Mo maximum)")
    const extension = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg"
    const blob = await put(`${folder}/${kind.toLowerCase()}.${extension}`, file, {
      access: "public",
      token,
      addRandomSuffix: true,
      contentType: file.type,
    })
    await prisma.opsPartyDocument.create({
      data: {
        customerId: owner.customerId ?? null,
        supplierId: owner.supplierId ?? null,
        kind,
        url: blob.url,
        contentType: file.type,
        sizeBytes: file.size,
        uploadedByUserId,
      },
    })
    saved += 1
  }
  return saved
}

/** Champ texte nettoyé d'un formulaire. */
export function formText(formData: FormData, name: string, max = 191) {
  const value = formData.get(name)
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, max) : null
}
