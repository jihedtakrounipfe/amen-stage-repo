import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { countGap, pocketOf } from "./cash-math"

describe("arrêté de caisse vendeur", () => {
  it("à rendre = fond + espèces − versé − dépenses", () => {
    assert.equal(pocketOf([{ kind: "FLOAT", amountMillimes: 50_000 }, { kind: "PETTY", amountMillimes: 10_000 }], 300_000), 340_000)
  })

  it("manque : versement compté + manque noté = soldé", () => {
    const expected = pocketOf([], 300_000)
    const gap = countGap(expected, 295_000)
    assert.equal(gap, -5_000)
    assert.equal(pocketOf([{ kind: "REMITTANCE", amountMillimes: 295_000 }, { kind: "SHORTAGE", amountMillimes: 5_000 }], 300_000), 0)
  })

  it("excès : versement compté − excès noté = soldé", () => {
    assert.equal(countGap(300_000, 302_000), 2_000)
    assert.equal(pocketOf([{ kind: "REMITTANCE", amountMillimes: 302_000 }, { kind: "SURPLUS", amountMillimes: 2_000 }], 300_000), 0)
  })

  it("deux versements dans la journée (deux tournées)", () => {
    const morning = [{ kind: "REMITTANCE", amountMillimes: 200_000 }]
    assert.equal(pocketOf(morning, 200_000 + 150_000), 150_000)
  })
})
