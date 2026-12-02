"use client"

import { useRouter } from "next/navigation"
import { setShopRequestStatus } from "@/app/actions/amen-shop-admin"

const STATUSES = [
  { value: "NEW", label: "Nouvelle" },
  { value: "PROCESSED", label: "Traitée" },
  { value: "CONVERTED", label: "Convertie" },
  { value: "ARCHIVED", label: "Archivée" },
]

export function ShopRequestStatusSelect({ id, status }: { id: string; status: string }) {
  const router = useRouter()

  return (
    <select
      className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
      value={status}
      onChange={async (event) => {
        await setShopRequestStatus(id, event.target.value)
        router.refresh()
      }}
    >
      {STATUSES.map((item) => (
        <option key={item.value} value={item.value}>
          {item.label}
        </option>
      ))}
    </select>
  )
}
