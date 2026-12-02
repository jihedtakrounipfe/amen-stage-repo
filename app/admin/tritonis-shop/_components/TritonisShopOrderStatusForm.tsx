"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import {
  markTritonisShopOrderPaid,
  updateTritonisShopOrderStatus,
} from "@/app/actions/tritonis-shop-orders-admin"
import type { TritonisShopOrderStatus } from "@prisma/client"

const STATUSES: TritonisShopOrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "IN_TRANSIT",
  "DELIVERED",
  "CANCELLED",
]

export function TritonisShopOrderStatusForm({
  orderId,
  current,
}: {
  orderId: string
  current: TritonisShopOrderStatus
}) {
  const router = useRouter()
  const [pending, start] = useTransition()

  function save(formData: FormData) {
    start(async () => {
      await updateTritonisShopOrderStatus(formData)
      router.refresh()
    })
  }

  function paid() {
    start(async () => {
      await markTritonisShopOrderPaid(orderId)
      router.refresh()
    })
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="font-semibold">Mise à jour du colis</h2>
      <form action={save} className="space-y-3">
        <input type="hidden" name="id" value={orderId} />
        <select name="status" defaultValue={current} className="w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
        <textarea
          name="message"
          rows={2}
          placeholder="Message visible par le client (optionnel)"
          className="w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
        />
        <button type="submit" disabled={pending} className="rounded-lg bg-[#f05a28] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          Enregistrer le statut
        </button>
      </form>
      <button type="button" onClick={paid} disabled={pending} className="text-sm font-medium text-[#f05a28]">
        Marquer comme payée
      </button>
    </div>
  )
}
