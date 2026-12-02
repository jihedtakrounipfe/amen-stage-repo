import { test } from "node:test"
import assert from "node:assert/strict"
import { canDecideOwn, decisionsFor, inventorySummary, lineGap, pickSample, type InventoryCandidate } from "./inventory-math"

const rows: InventoryCandidate[] = [
  { productId: "a", onHand: 24, sellMillimes: 12_000, unitsPerCarton: 12, sold30: 50, activity: "GROS" },
  { productId: "b", onHand: 0, sellMillimes: 90_000, unitsPerCarton: 1, sold30: 80, activity: "GROS" },
  { productId: "c", onHand: 5, sellMillimes: 100_000, unitsPerCarton: 1, sold30: 0, activity: "DETAIL" },
  { productId: "d", onHand: 2, sellMillimes: 1_000, unitsPerCarton: 1, sold30: 3, activity: "GROS" },
]

test("inventaire complet : tous les articles en stock", () => {
  assert.deepEqual(pickSample(rows, "FULL"), ["a", "c", "d"])
})

test("échantillons : plus chers, plus vendus, activité, choisis", () => {
  // a : 2 cartons × 12 TND = 24 TND ; c : 5 × 100 TND = 500 TND ; d : 2 TND
  assert.deepEqual(pickSample(rows, "TOP_VALUE", { count: 2 }), ["c", "a"])
  // b n'est plus en stock mais se vend beaucoup : on le contrôle quand même.
  assert.deepEqual(pickSample(rows, "TOP_SOLD", { count: 2 }), ["b", "a"])
  assert.deepEqual(pickSample(rows, "ACTIVITY", { activity: "GROS" }), ["a", "d"])
  assert.deepEqual(pickSample(rows, "PICK", { productIds: ["d", "zzz", "d", "b"] }), ["d", "b"])
})

test("tirage au hasard : N articles en stock, sans doublon", () => {
  const picked = pickSample(rows, "RANDOM", { count: 2, random: () => 0 })
  assert.equal(picked.length, 2)
  assert.equal(new Set(picked).size, 2)
  assert.ok(picked.every((id) => ["a", "c", "d"].includes(id)))
  assert.throws(() => pickSample(rows, "AUTRE"))
})

test("écarts et justesse", () => {
  assert.equal(lineGap({ expectedQty: 10, countedQty: null }), null)
  assert.equal(lineGap({ expectedQty: 10, countedQty: 7 }), -3)
  const summary = inventorySummary([
    { expectedQty: 24, countedQty: 18, unitsPerCarton: 12, costMillimes: 9_000, sellMillimes: 12_000 },
    { expectedQty: 5, countedQty: 6, unitsPerCarton: 1, costMillimes: 80_000, sellMillimes: 100_000 },
    { expectedQty: 2, countedQty: 2, unitsPerCarton: 1, costMillimes: 500, sellMillimes: 1_000 },
    { expectedQty: 3, countedQty: null, unitsPerCarton: 1, costMillimes: 500, sellMillimes: 1_000 },
  ])
  assert.equal(summary.counted, 3)
  assert.equal(summary.exact, 1)
  assert.equal(summary.accuracy, 33)
  assert.equal(summary.shortUnits, 6)
  assert.equal(summary.shortSell, 6_000)
  assert.equal(summary.shortCost, 4_500)
  assert.equal(summary.overUnits, 1)
  assert.equal(summary.overCost, 80_000)
})

test("décisions : vendeur seulement pour un manquant en voiture ; pas d'auto-validation", () => {
  assert.deepEqual(decisionsFor(-2, true), ["SELLER", "COMPANY", "NONE"])
  assert.deepEqual(decisionsFor(-2, false), ["COMPANY", "NONE"])
  assert.deepEqual(decisionsFor(3, true), ["COMPANY", "NONE"])
  assert.deepEqual(decisionsFor(0, true), [])
  assert.equal(canDecideOwn({ userId: "u1", role: "AGENT", counters: ["u1", "u2"] }), false)
  assert.equal(canDecideOwn({ userId: "u1", role: "ADMIN", counters: ["u1"] }), true)
  assert.equal(canDecideOwn({ userId: "u3", role: "AGENT", counters: ["u1", null] }), true)
})
