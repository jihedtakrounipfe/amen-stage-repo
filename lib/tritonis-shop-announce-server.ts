import { cache } from "react"
import { findTritonisShopAnnouncements } from "@/lib/tritonis-shop-announce-store"

export const listTritonisShopAnnouncements = cache(findTritonisShopAnnouncements)

export const listActiveTritonisShopAnnouncements = cache(async () => {
  const rows = await findTritonisShopAnnouncements()
  return rows.filter((row) => row.isActive)
})
