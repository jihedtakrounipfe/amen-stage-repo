import type { Prisma } from "@prisma/client"

/** Champs « conditionnement » d'une fiche article. */
export function packagingFromForm(formData: FormData) {
  const per = Math.round(Number(String(formData.get("unitsPerCarton") ?? "1").replace(",", ".")))
  if (!Number.isFinite(per) || per < 1 || per > 10_000) throw new Error("Pièces par carton : nombre entier de 1 à 10 000")
  const premium = Number(String(formData.get("unitPremium") ?? "0").replace(",", ".").replace("%", "")) || 0
  if (premium < 0 || premium > 100) throw new Error("Majoration à la pièce : de 0 à 100 %")
  const unitBarcode = String(formData.get("unitBarcode") ?? "").trim() || null
  return {
    unitsPerCarton: per,
    unitPremiumBp: per > 1 ? Math.round(premium * 100) : 0,
    unitSale: per > 1 ? formData.get("unitSale") === "1" : true,
    unitBarcode: per > 1 ? unitBarcode : null,
  }
}

/**
 * Un article passe de « 1 pièce par carton » à N pièces, alors que son stock était compté en cartons :
 * tout ce qui a été compté jusque-là (stock, mouvements, chargements, gratuités) est converti en pièces,
 * et les anciennes lignes de vente et d'achat deviennent des lignes « carton de N ».
 * Les montants ne changent pas.
 */
export async function convertCountsToPieces(tx: Prisma.TransactionClient, productId: string, factor: number) {
  if (factor <= 1) return
  await tx.opsStock.updateMany({ where: { productId }, data: { onHand: { multiply: factor }, reserved: { multiply: factor } } })
  await tx.opsStockMove.updateMany({ where: { productId }, data: { qty: { multiply: factor } } })
  await tx.opsSortieLine.updateMany({
    where: { productId },
    data: {
      openingQty: { multiply: factor },
      qtyOut: { multiply: factor },
      qtySold: { multiply: factor },
      qtyFree: { multiply: factor },
      qtyBack: { multiply: factor },
      qtyMissing: { multiply: factor },
    },
  })
  await tx.opsSortieLine.updateMany({ where: { productId, qtyCounted: { not: null } }, data: { qtyCounted: { multiply: factor } } })
  await tx.opsFreeIssue.updateMany({ where: { productId }, data: { qty: { multiply: factor } } })
  await tx.opsDocumentLine.updateMany({ where: { productId, packSize: 1 }, data: { packSize: factor } })
  await tx.opsPurchaseLine.updateMany({ where: { productId, packSize: 1 }, data: { packSize: factor } })
}
