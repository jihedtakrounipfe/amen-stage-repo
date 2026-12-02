import { prisma } from "@/lib/prisma"
import type { OpsContext } from "@/lib/ops/context"
import { canSeeCustomer } from "@/lib/ops/access"

/** Un client hors de son portefeuille (vendeur, zone) ne peut être ni modifié ni servi. */
export async function assertCustomerAccess(ctx: OpsContext, customerId: string) {
  const customer = await prisma.opsCustomer.findUnique({ where: { id: customerId }, select: { sellerUserId: true, zoneId: true, category: true } })
  if (!customer) throw new Error("Client introuvable")
  const ok = canSeeCustomer({
    seeAll: ctx.seeAllClients,
    sellerUserId: ctx.userId,
    customerSellerUserId: customer.sellerUserId,
    customerZoneId: customer.zoneId,
    zoneIds: ctx.zoneIds,
    categories: ctx.categories,
    customerCategory: customer.category,
  })
  if (!ok) throw new Error("Ce client n'est pas dans votre portefeuille")
}
