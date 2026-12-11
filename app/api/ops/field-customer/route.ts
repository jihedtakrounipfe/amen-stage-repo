import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { getOpsContext, type OpsContext } from "@/lib/ops/context"
import { prisma } from "@/lib/prisma"
import { opTime } from "@/lib/ops/field-ops"
import { formText, savePartyPhotos } from "@/lib/ops/party-docs"
import { matchGovernorate } from "@/lib/ops/tunisia"
import { customerType } from "@/lib/ops/customer-types"
import { safeErrorMessage } from "@/lib/api-authz-input"

/**
 * Client ajouté par le vendeur sur le terrain (souvent sans réseau, envoyé plus tard).
 * L'identifiant vient du téléphone : renvoyer deux fois le même client ne crée pas de doublon,
 * et une vente faite hors ligne pour ce client retrouve sa fiche.
 */
export async function POST(request: Request) {
  let ctx: OpsContext
  try {
    ctx = await getOpsContext()
  } catch {
    return NextResponse.json({ ok: false, error: "Non authentifié" }, { status: 401 })
  }
  if (!ctx.canSell && ctx.role !== "ADMIN") return NextResponse.json({ ok: false, error: "Droit insuffisant" }, { status: 403 })

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ ok: false, error: "Envoi illisible" }, { status: 400 })
  }
  const id = formText(formData, "id", 40)
  if (!id || !/^[a-z0-9_-]{12,40}$/i.test(id)) return NextResponse.json({ ok: false, error: "Identifiant invalide" }, { status: 400 })

  const existing = await prisma.opsCustomer.findUnique({ where: { id }, include: { _count: { select: { partyDocuments: true } } } })
  if (existing) {
    // Déjà reçu (envoi répété) : on complète seulement les photos si elles manquaient,
    // et seulement pour le vendeur qui a ouvert la fiche (ou qui voit tous les clients).
    const sameAuthor = existing.openedByUserId === ctx.userId || existing.sellerUserId === ctx.userId || ctx.seeAllClients
    if (sameAuthor && existing._count.partyDocuments === 0) await savePartyPhotos(formData, { customerId: id }, ctx.userId).catch(() => 0)
    return NextResponse.json({ ok: true, id, duplicate: true })
  }

  const name = formText(formData, "name", 120)
  if (!name) return NextResponse.json({ ok: false, error: "Nom du commerce obligatoire" }, { status: 400 })
  const lat = Number(formData.get("lat"))
  const lng = Number(formData.get("lng"))
  const zoneId = formText(formData, "zoneId", 40)
  const zone = zoneId ? await prisma.opsZone.findUnique({ where: { id: zoneId } }) : null
  const at = opTime(Number(formData.get("at")))

  try {
    await prisma.opsCustomer.create({
      data: {
        id,
        name,
        category: customerType(formText(formData, "category")).value,
        ...(formData.has("managerName")
          ? { firstName: null, lastName: formText(formData, "managerName", 120) }
          : { firstName: formText(formData, "firstName"), lastName: formText(formData, "lastName") }),
        nickname: formText(formData, "nickname"),
        phone: formText(formData, "phone", 40),
        cin: formText(formData, "cin", 20),
        taxId: formText(formData, "taxId", 40),
        rne: formText(formData, "rne", 40),
        governorate: matchGovernorate(formText(formData, "governorate")) ?? zone?.governorate ?? null,
        delegation: formText(formData, "delegation") ?? zone?.delegation ?? null,
        city: formText(formData, "delegation") ?? zone?.city ?? null,
        address: formText(formData, "address", 191),
        zoneId: zone?.id ?? null,
        lat: Number.isFinite(lat) && lat !== 0 && Math.abs(lat) <= 90 ? lat : null,
        lng: Number.isFinite(lng) && lng !== 0 && Math.abs(lng) <= 180 ? lng : null,
        sellerUserId: ctx.userId,
        openedByUserId: ctx.userId,
        openedAt: at,
        lastVisitAt: at,
        profileStatus: "A_COMPLETER",
      },
    })
  } catch (error) {
    console.error("ops field-customer: creation refusee")
    return NextResponse.json({ ok: false, error: safeErrorMessage(error, "Création refusée") }, { status: 400 })
  }

  let photos = 0
  let photoError: string | null = null
  try {
    photos = await savePartyPhotos(formData, { customerId: id }, ctx.userId)
  } catch (error) {
    // Le client est créé ; les photos manquantes seront reprises au bureau.
    photoError = safeErrorMessage(error, "Photos non enregistrées")
  }
  revalidatePath("/ops/clients")
  revalidatePath("/ops/carte")
  return NextResponse.json({ ok: true, id, photos, photoError })
}
