import { cache } from "react"
import { findShopAnnouncements } from "@/lib/amen-shop-announce-store"

export const listShopAnnouncements = cache(findShopAnnouncements)

export const listActiveShopAnnouncements = cache(async () => {
  const rows = await findShopAnnouncements()
  return rows.filter((row) => row.isActive)
})
