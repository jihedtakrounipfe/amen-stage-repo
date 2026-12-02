import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { purchaseDebt, purchaseOpen, rasMillimes, settleSlice } from "./ras"
import { cadenceLabel, ruleIsDue } from "./visits"
import { agingBucket, clientHealth, coverageRateBp, productCoverage } from "./coverage-products"

describe("retenue à la source", () => {
  it("calcule 1,5 % du HT", () => {
    assert.equal(rasMillimes(1_000_000, 150), 15_000)
  })

  it("retient la RAS sur la part de HT et laisse le net fournisseur", () => {
    const row = {
      htMillimes: 1_000_000,
      vatMillimes: 190_000,
      landedMillimes: 1_000_000,
      paidMillimes: 0,
      rasMillimes: 0,
      rasBp: 150,
    }
    assert.equal(purchaseDebt(row), 1_190_000)
    const slice = settleSlice(row, 1_190_000, true)
    assert.equal(slice.ras, 15_000)
    assert.equal(slice.net, 1_175_000)
    assert.equal(purchaseOpen({ ...row, paidMillimes: slice.net, rasMillimes: slice.ras }), 0)
  })
})

describe("passages clients", () => {
  const monday = new Date("2026-11-23T08:00:00")

  it("demande un lundi", () => {
    assert.equal(ruleIsDue({ cadence: "WEEKDAY", everyDays: 7, weekday: 1 }, null, monday), true)
    assert.equal(ruleIsDue({ cadence: "WEEKDAY", everyDays: 7, weekday: 3 }, null, monday), false)
    assert.equal(cadenceLabel({ cadence: "WEEKDAY", everyDays: 7, weekday: 1 }), "Chaque lundi")
  })

  it("revient après N jours", () => {
    const yesterday = new Date("2026-11-22T08:00:00")
    assert.equal(ruleIsDue({ cadence: "EVERY_N_DAYS", everyDays: 2, weekday: null }, yesterday, monday), false)
    const old = new Date("2026-11-18T08:00:00")
    assert.equal(ruleIsDue({ cadence: "EVERY_N_DAYS", everyDays: 2, weekday: null }, old, monday), true)
  })
})

describe("couverture et marge", () => {
  it("mesure les clients touchés par produit", () => {
    const rows = productCoverage(
      [{ id: "p1", name: "Huile" }],
      [
        { productId: "p1", customerId: "a", qty: 2, htMillimes: 10_000, marginMillimes: 3_000 },
        { productId: "p1", customerId: "a", qty: 1, htMillimes: 5_000, marginMillimes: 1_000 },
        { productId: "p1", customerId: "b", qty: 1, htMillimes: 5_000, marginMillimes: 2_000 },
      ],
      4,
    )
    assert.equal(rows[0].buyers, 2)
    assert.equal(rows[0].coverageBp, 5000)
    assert.equal(rows[0].marginMillimes, 6_000)
    assert.equal(coverageRateBp(1, 4), 2500)
  })

  it("classe un retard client", () => {
    const due = new Date("2026-08-01")
    assert.equal(agingBucket(due, new Date("2026-11-22")), "j90plus")
    assert.equal(clientHealth({ rating: 5, overdueMillimes: 1000, oldestDays: 80 }), "Fragile")
  })
})
