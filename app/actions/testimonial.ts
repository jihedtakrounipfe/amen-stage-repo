"use server"

import { prisma } from "@/lib/prisma"
import { revalidatePath, revalidateTag } from "next/cache"
import { BusinessUnit } from "@prisma/client"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { createMultilingualText, type MultilingualText } from "@/lib/i18n"

export type TestimonialInput = {
  authorFr: string
  authorEn?: string
  authorAr?: string
  roleFr?: string
  roleEn?: string
  roleAr?: string
  textFr: string
  textEn?: string
  textAr?: string
  rating?: number
  initials?: string
  sortOrder?: number
  isActive?: boolean
}

function buildLocalized(fr: string, en?: string, ar?: string): MultilingualText {
  return createMultilingualText(fr.trim(), en?.trim() || undefined, ar?.trim() || undefined)
}

function revalidateTestimonials() {
  revalidatePath("/trading")
  revalidatePath("/admin/trading/testimonials")
  revalidateTag("trading-active-testimonials")
}

export async function listTestimonials(businessUnit: BusinessUnit = BusinessUnit.TRADING) {
  const user = await getSessionUser()
  await assertPermission(user.id, `${businessUnit.toLowerCase()}:cms:read`)

  return prisma.testimonial.findMany({
    where: { businessUnit },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  })
}

export async function getActiveTestimonials(businessUnit: BusinessUnit = BusinessUnit.TRADING) {
  return prisma.testimonial.findMany({
    where: { businessUnit, isActive: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  })
}

export async function createTestimonial(
  data: TestimonialInput,
  businessUnit: BusinessUnit = BusinessUnit.TRADING
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, `${businessUnit.toLowerCase()}:cms:create`)

    if (!data.authorFr.trim() || !data.textFr.trim()) {
      return { success: false as const, error: "Auteur et texte sont obligatoires" }
    }

    const rating = Math.min(5, Math.max(1, data.rating ?? 5))
    const initials =
      data.initials?.trim() ||
      data.authorFr
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || "")
        .join("")

    const maxOrder = await prisma.testimonial.aggregate({
      where: { businessUnit },
      _max: { sortOrder: true },
    })

    const created = await prisma.testimonial.create({
      data: {
        businessUnit,
        author: buildLocalized(data.authorFr, data.authorEn, data.authorAr),
        role:
          data.roleFr?.trim()
            ? buildLocalized(data.roleFr, data.roleEn, data.roleAr)
            : undefined,
        text: buildLocalized(data.textFr, data.textEn, data.textAr),
        rating,
        initials: initials || null,
        sortOrder: data.sortOrder ?? (maxOrder._max.sortOrder ?? 0) + 1,
        isActive: data.isActive ?? true,
      },
    })

    revalidateTestimonials()
    return { success: true as const, data: created }
  } catch (error: any) {
    console.error("createTestimonial", error)
    return { success: false as const, error: error.message || "Erreur" }
  }
}

export async function updateTestimonial(
  id: string,
  data: TestimonialInput,
  businessUnit: BusinessUnit = BusinessUnit.TRADING
) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, `${businessUnit.toLowerCase()}:cms:update`)

    const existing = await prisma.testimonial.findFirst({
      where: { id, businessUnit },
    })
    if (!existing) {
      return { success: false as const, error: "Témoignage introuvable" }
    }

    if (!data.authorFr.trim() || !data.textFr.trim()) {
      return { success: false as const, error: "Auteur et texte sont obligatoires" }
    }

    const rating = Math.min(5, Math.max(1, data.rating ?? existing.rating))
    const initials =
      data.initials?.trim() ||
      data.authorFr
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || "")
        .join("")

    const updated = await prisma.testimonial.update({
      where: { id },
      data: {
        author: buildLocalized(data.authorFr, data.authorEn, data.authorAr),
        role:
          data.roleFr?.trim()
            ? buildLocalized(data.roleFr, data.roleEn, data.roleAr)
            : null,
        text: buildLocalized(data.textFr, data.textEn, data.textAr),
        rating,
        initials: initials || null,
        sortOrder: data.sortOrder ?? existing.sortOrder,
        isActive: data.isActive ?? existing.isActive,
      },
    })

    revalidateTestimonials()
    return { success: true as const, data: updated }
  } catch (error: any) {
    console.error("updateTestimonial", error)
    return { success: false as const, error: error.message || "Erreur" }
  }
}

export async function setTestimonialActive(id: string, isActive: boolean) {
  try {
    const user = await getSessionUser()
    const existing = await prisma.testimonial.findUnique({ where: { id } })
    if (!existing) {
      return { success: false as const, error: "Témoignage introuvable" }
    }

    await assertPermission(
      user.id,
      `${existing.businessUnit.toLowerCase()}:cms:update`
    )

    await prisma.testimonial.update({
      where: { id },
      data: { isActive },
    })

    revalidateTestimonials()
    return { success: true as const }
  } catch (error: any) {
    console.error("setTestimonialActive", error)
    return { success: false as const, error: error.message || "Erreur" }
  }
}

export async function deleteTestimonial(id: string) {
  try {
    const user = await getSessionUser()
    const existing = await prisma.testimonial.findUnique({ where: { id } })
    if (!existing) {
      return { success: false as const, error: "Témoignage introuvable" }
    }

    await assertPermission(
      user.id,
      `${existing.businessUnit.toLowerCase()}:cms:delete`
    )

    await prisma.testimonial.delete({ where: { id } })
    revalidateTestimonials()
    return { success: true as const }
  } catch (error: any) {
    console.error("deleteTestimonial", error)
    return { success: false as const, error: error.message || "Erreur" }
  }
}

/** Soumission publique : créée masquée, visible uniquement après validation admin. */
export async function submitPublicTestimonial(data: {
  author: string
  role?: string
  text: string
  rating?: number
}) {
  try {
    const author = String(data.author || "").trim()
    const role = String(data.role || "").trim()
    const text = String(data.text || "").trim()
    const rating = Math.min(5, Math.max(1, Number(data.rating) || 5))

    if (author.length < 2) {
      return { success: false as const, error: "NAME_REQUIRED" }
    }
    if (text.length < 10) {
      return { success: false as const, error: "TEXT_REQUIRED" }
    }
    if (author.length > 80 || text.length > 1000 || role.length > 80) {
      return { success: false as const, error: "TOO_LONG" }
    }

    const initials = author
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || "")
      .join("")

    const maxOrder = await prisma.testimonial.aggregate({
      where: { businessUnit: BusinessUnit.TRADING },
      _max: { sortOrder: true },
    })

    await prisma.testimonial.create({
      data: {
        businessUnit: BusinessUnit.TRADING,
        author: buildLocalized(author),
        role: role ? buildLocalized(role) : undefined,
        text: buildLocalized(text),
        rating,
        initials: initials || null,
        sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
        isActive: false,
      },
    })

    revalidatePath("/admin/trading/testimonials")
    return { success: true as const }
  } catch (error: any) {
    console.error("submitPublicTestimonial", error)
    return { success: false as const, error: error.message || "Erreur" }
  }
}

/** Importe les 3 témoignages par défaut s’il n’y en a aucun. */
export async function ensureDefaultTestimonials() {
  const user = await getSessionUser()
  await assertPermission(user.id, "trading:cms:read")
  const count = await prisma.testimonial.count({
    where: { businessUnit: BusinessUnit.TRADING },
  })
  if (count > 0) return { created: 0 }

  const defaults = [
    {
      authorFr: "M. Ben Ali",
      authorEn: "M. Ben Ali",
      authorAr: "السيد بن علي",
      roleFr: "Client Tunisie",
      roleEn: "Tunisia client",
      roleAr: "عميل تونس",
      textFr:
        "Parcours clair avec Tritonis Motors : un prix compréhensible et une équipe professionnelle.",
      textEn:
        "A clear process with Tritonis Motors: an understandable price and a professional team.",
      textAr: "مسار واضح مع Tritonis Motors: سعر مفهوم وفريق محترف.",
      initials: "MB",
      sortOrder: 1,
    },
    {
      authorFr: "Mme. Trabelsi",
      authorEn: "Mme. Trabelsi",
      authorAr: "السيدة طرابلسي",
      roleFr: "Tunis",
      roleEn: "Tunis",
      roleAr: "تونس",
      textFr:
        "J’ai acheté mon véhicule via Tritonis Motors. Les rôles de chacun étaient clairs du début à la fin.",
      textEn:
        "I bought my vehicle through Tritonis Motors. Everyone’s role was clear from start to finish.",
      textAr:
        "اشتريت مركبتي عبر Tritonis Motors. كانت أدوار كل طرف واضحة من البداية إلى النهاية.",
      initials: "MT",
      sortOrder: 2,
    },
    {
      authorFr: "M. Khelifi",
      authorEn: "M. Khelifi",
      authorAr: "السيد خليفي",
      roleFr: "Client",
      roleEn: "Client",
      roleAr: "عميل",
      textFr:
        "Bon suivi sur un véhicule hybride rechargeable, du choix du modèle jusqu’à l’expédition.",
      textEn:
        "Good follow-up on a plug-in hybrid, from choosing the model to shipping.",
      textAr:
        "متابعة جيدة لمركبة هجينة قابلة للشحن، من اختيار الطراز حتى الشحن.",
      initials: "MK",
      sortOrder: 3,
    },
  ]

  for (const item of defaults) {
    await prisma.testimonial.create({
      data: {
        businessUnit: BusinessUnit.TRADING,
        author: buildLocalized(item.authorFr, item.authorEn, item.authorAr),
        role: buildLocalized(item.roleFr, item.roleEn, item.roleAr),
        text: buildLocalized(item.textFr, item.textEn, item.textAr),
        rating: 5,
        initials: item.initials,
        sortOrder: item.sortOrder,
        isActive: true,
      },
    })
  }

  return { created: defaults.length }
}
