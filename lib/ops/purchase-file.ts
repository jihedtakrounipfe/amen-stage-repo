import { put } from "@vercel/blob"
import { prisma } from "@/lib/prisma"
import { isInlineSafeType } from "@/lib/document-download-access"

const MAX_BYTES = 8 * 1024 * 1024

/** Range la facture fournisseur (photo ou PDF) sous un nom aléatoire et la lie à l'achat. */
export async function savePurchaseFile(purchaseId: string, file: File) {
  const token = process.env.BLOB_TRADING_READ_WRITE_TOKEN
  if (!token) throw new Error("Stockage des pièces non configuré (BLOB_TRADING_READ_WRITE_TOKEN)")
  if (!isInlineSafeType(file.type)) throw new Error("Facture jointe : photo ou PDF seulement")
  if (file.size > MAX_BYTES) throw new Error("Facture jointe trop lourde (8 Mo maximum)")
  const extension = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg"
  const blob = await put(`OPS_ACHATS/${purchaseId}/facture.${extension}`, file, { access: "public", token, addRandomSuffix: true, contentType: file.type })
  await prisma.opsPurchase.update({ where: { id: purchaseId }, data: { attachmentUrl: blob.url, attachmentType: file.type } })
}
