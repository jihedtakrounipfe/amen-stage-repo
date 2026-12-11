import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { getOpsContext, type OpsContext } from "@/lib/ops/context"
import { prisma } from "@/lib/prisma"
import { formText, savePartyPhotos } from "@/lib/ops/party-docs"
import { matchGovernorate } from "@/lib/ops/tunisia"
import { customerType } from "@/lib/ops/customer-types"
import { assertCustomerAccess } from "@/lib/ops/guards"
import { audit } from "@/lib/ops/grants"
import { safeErrorMessage } from "@/lib/api-authz-input"

/**
 * Le vendeur corrige une fiche client sur le terrain (téléphone, gérant, lieu, GPS, pièces…).
 * Jamais le crédit, le délai de paiement ni le vendeur attribué : ce sont des points sensibles réservés au bureau.
 * Une pièce d'identité, un matricule ou un nom changé repasse le dossier « à compléter » pour vérification.
 */
const FIELDS = ["name", "nickname", "managerName", "phone", "category", "governorate", "delegation", "zoneId", "address", "taxId", "cin", "rne"] as const
const CHECKED = new Set(["name", "taxId", "cin", "rne"])

export async function POST(request: Request) {
  let ctx: OpsContext
  try {
    ctx = await getOpsContext()
  } catch {
    return NextResponse.json({ ok: false, error: "Non authentifié" }, { status: 401 })
  }
  if (!ctx.canCustomerEdit) return NextResponse.json({ ok: false, error: "Vous n’avez pas le droit de modifier les fiches clients" }, { status: 403 })
  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ ok: false, error: "Envoi illisible" }, { status: 400 })
  }
  const id = formText(formData, "id", 40) || ""
  try {
    await assertCustomerAccess(ctx, id)
  } catch (error) {
    return NextResponse.json({ ok: false, error: safeErrorMessage(error, "Accès refusé") }, { status: 403 })
  }
  const before = await prisma.opsCustomer.findUnique({ where: { id } })
  if (!before) return NextResponse.json({ ok: false, error: "Client introuvable" }, { status: 404 })

  const next: Record<string, string | null> = {}
  for (const field of FIELDS) if (formData.has(field)) next[field] = formText(formData, field, field === "address" ? 191 : 120)
  const name = next.name ?? before.name
  if (!name) return NextResponse.json({ ok: false, error: "Le nom du commerce est obligatoire" }, { status: 400 })
  const zone = next.zoneId ? await prisma.opsZone.findUnique({ where: { id: next.zoneId } }) : null
  const data = {
    name,
    ...("nickname" in next ? { nickname: next.nickname } : {}),
    ...("managerName" in next ? { firstName: null, lastName: next.managerName } : {}),
    ...("phone" in next ? { phone: next.phone } : {}),
    ...("category" in next ? { category: customerType(next.category).value } : {}),
    ...("governorate" in next ? { governorate: matchGovernorate(next.governorate) } : {}),
    ...("delegation" in next ? { delegation: next.delegation, city: next.delegation } : {}),
    ...("zoneId" in next ? { zoneId: zone?.id ?? null } : {}),
    ...("address" in next ? { address: next.address } : {}),
    ...("taxId" in next ? { taxId: next.taxId?.toUpperCase() ?? null } : {}),
    ...("cin" in next ? { cin: next.cin?.replace(/\D/g, "") || null } : {}),
    ...("rne" in next ? { rne: next.rne?.toUpperCase() ?? null } : {}),
  }
  // Position GPS : seulement si le vendeur l'a reprise devant le commerce.
  const lat = Number(formData.get("lat"))
  const lng = Number(formData.get("lng"))
  const gps = formData.get("gpsUpdate") === "1" && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && lat !== 0
  const changed = Object.keys(data).filter((key) => String((before as Record<string, unknown>)[key] ?? "") !== String((data as Record<string, unknown>)[key] ?? ""))
  let photos = 0
  try {
    photos = await savePartyPhotos(formData, { customerId: id }, ctx.userId)
  } catch (error) {
    return NextResponse.json({ ok: false, error: safeErrorMessage(error, "Photos non enregistrées") }, { status: 400 })
  }
  const recheck = photos > 0 || changed.some((key) => CHECKED.has(key))
  const updated = await prisma.opsCustomer.update({
    where: { id },
    data: { ...data, ...(gps ? { lat, lng } : {}), ...(recheck ? { profileStatus: "A_COMPLETER" } : {}) },
    include: { zone: true },
  })
  await audit(ctx.userId, "CLIENT_TERRAIN", id, { champs: [...changed, ...(gps ? ["gps"] : []), ...(photos ? [`${photos} photo(s)`] : [])] })
  revalidatePath("/ops/clients")
  revalidatePath("/ops/carte")
  return NextResponse.json({
    ok: true,
    customer: {
      id: updated.id,
      name: updated.name,
      city: updated.city,
      category: updated.category,
      phone: updated.phone,
      address: updated.address,
      lat: updated.lat,
      lng: updated.lng,
      nickname: updated.nickname,
      firstName: updated.firstName,
      lastName: updated.lastName,
      taxId: updated.taxId,
      cin: updated.cin,
      rne: updated.rne,
      governorate: updated.governorate ?? updated.zone?.governorate ?? null,
      delegation: updated.delegation ?? updated.zone?.delegation ?? null,
      zoneId: updated.zoneId,
      profileStatus: updated.profileStatus,
      creditLimitMillimes: updated.creditLimitMillimes,
      lastVisitAt: updated.lastVisitAt?.toISOString() ?? null,
    },
  })
}
