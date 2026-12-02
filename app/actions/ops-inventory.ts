"use server"

import { revalidatePath } from "next/cache"
import { cancelInventory, createInventory, decideInventory, saveInventoryCounts } from "@/lib/ops/inventory"

function fail(error: unknown) {
  return { ok: false as const, error: error instanceof Error ? error.message : "Action impossible" }
}

function refresh() {
  revalidatePath("/ops/inventaires")
  revalidatePath("/ops/stock")
  revalidatePath("/ops")
}

export async function createInventoryAction(formData: FormData) {
  try {
    const inventory = await createInventory({
      locationId: String(formData.get("locationId") || ""),
      scope: String(formData.get("scope") || ""),
      count: Number(formData.get("count") || 10),
      productIds: formData.getAll("productId").map(String).filter(Boolean),
      activity: String(formData.get("activity") || "") || null,
      blind: formData.get("blind") === "1",
      note: String(formData.get("note") || "") || null,
    })
    refresh()
    return { ok: true as const, id: inventory.id, number: inventory.number }
  } catch (error) {
    return fail(error)
  }
}

export async function saveInventoryCountsAction(input: { id: string; counts: Array<{ productId: string; qty: number; note?: string | null }>; finish?: boolean }) {
  try {
    const result = await saveInventoryCounts(input)
    refresh()
    return { ok: true as const, ...result }
  } catch (error) {
    return fail(error)
  }
}

export async function decideInventoryAction(formData: FormData) {
  try {
    const decisions: Record<string, string> = {}
    for (const [key, value] of formData.entries()) {
      if (key.startsWith("decision_")) decisions[key.slice(9)] = String(value)
    }
    await decideInventory({ id: String(formData.get("id") || ""), decisions, note: String(formData.get("note") || "") || null })
    refresh()
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function cancelInventoryAction(formData: FormData) {
  try {
    await cancelInventory({ id: String(formData.get("id") || ""), reason: String(formData.get("reason") || "") })
    refresh()
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}
