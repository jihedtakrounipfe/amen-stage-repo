import { redirect } from "next/navigation"
import { grosPath } from "@/lib/gros-path"

export const dynamic = "force-dynamic"

export default async function ShopLegacyLotPage() {
  redirect(await grosPath("/gros/categories"))
}
