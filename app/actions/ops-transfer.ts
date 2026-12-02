"use server"

import { revalidatePath } from "next/cache"
import { cancelTransfer, createTransfer, receiveTransfer, rejectTransfer, settleTransfer } from "@/lib/ops/transfers"

function fail(error: unknown) {
  return { ok: false as const, error: error instanceof Error ? error.message : "Action impossible" }
}

function refresh() {
  revalidatePath("/ops/stock")
  revalidatePath("/ops")
}

/** Lignes envoyées par le formulaire : line_<n>_product et line_<n>_qty (pièces). */
export async function createTransferAction(formData: FormData) {
  try {
    const lines: Array<{ productId: string; qty: number }> = []
    for (const [key, value] of formData.entries()) {
      const match = /^line_(\d+)_product$/.exec(key)
      if (match) lines.push({ productId: String(value), qty: Number(formData.get(`line_${match[1]}_qty`) || 0) })
    }
    const result = await createTransfer({
      fromId: String(formData.get("fromId") || ""),
      toId: String(formData.get("toId") || ""),
      note: String(formData.get("note") || ""),
      lines,
    })
    refresh()
    return { ok: true as const, message: result.received ? `${result.number} transféré et reçu` : `${result.number} envoyé : en attente de réception` }
  } catch (error) {
    return fail(error)
  }
}

export async function receiveTransferAction(formData: FormData) {
  try {
    const counted: Record<string, number> = {}
    for (const [key, value] of formData.entries()) {
      const match = /^got_(.+)$/.exec(key)
      if (match) counted[match[1]] = Number(value || 0)
    }
    const result = await receiveTransfer(String(formData.get("id")), counted, String(formData.get("note") || ""))
    refresh()
    return { ok: true as const, message: result.status === "ECART" ? `${result.number} reçu avec écart : à régler par la direction` : `${result.number} reçu` }
  } catch (error) {
    return fail(error)
  }
}

export async function rejectTransferAction(formData: FormData) {
  try {
    await rejectTransfer(String(formData.get("id")), String(formData.get("note") || ""))
    refresh()
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function cancelTransferAction(formData: FormData) {
  try {
    await cancelTransfer(String(formData.get("id")))
    refresh()
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function settleTransferAction(formData: FormData) {
  try {
    await settleTransfer(String(formData.get("id")), formData.get("mode") === "BACK" ? "BACK" : "LOSS", String(formData.get("note") || ""))
    refresh()
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}
