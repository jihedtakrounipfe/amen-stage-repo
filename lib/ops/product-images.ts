import { put } from "@vercel/blob"

/** Enregistre la photo d'un article (champ « image » d'un formulaire). Renvoie son adresse, ou null. */
export async function saveProductImage(formData: FormData, productKey: string) {
  const file = formData.get("image")
  if (!(file instanceof File) || file.size === 0) return null
  if (!file.type.startsWith("image/")) throw new Error("La photo doit être une image")
  if (file.size > 6 * 1024 * 1024) throw new Error("Photo trop lourde (6 Mo maximum)")
  const token = process.env.BLOB_TRADING_READ_WRITE_TOKEN
  if (!token) throw new Error("Stockage des photos non configuré")
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg"
  const blob = await put(`OPS_PRODUCTS/${productKey}.${extension}`, file, { access: "public", token, addRandomSuffix: true, contentType: file.type })
  return blob.url
}
