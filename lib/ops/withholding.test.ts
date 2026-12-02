import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { DEFAULT_WITHHOLDING_RULES, certificateNumber, withholdingApplies, withholdingOn, withholdingOnSlice } from "./withholding"

const goods = DEFAULT_WITHHOLDING_RULES.find((rule) => rule.code === "MARCHANDISES")!
const rent = DEFAULT_WITHHOLDING_RULES.find((rule) => rule.code === "LOYER")!

describe("retenue à la source", () => {
  it("ne s'applique pas sous le seuil de 1 000 TND TTC", () => {
    assert.equal(withholdingApplies(goods, 999_999), false)
    assert.equal(withholdingOn(goods, { ttcMillimes: 999_999, htMillimes: 840_000 }), 0)
  })

  it("applique 1 % du TTC à partir de 1 000 TND", () => {
    assert.equal(withholdingOn(goods, { ttcMillimes: 1_190_000, htMillimes: 1_000_000 }), 11_900)
  })

  it("applique le loyer sans seuil", () => {
    assert.equal(withholdingOn(rent, { ttcMillimes: 800_000, htMillimes: 800_000 }), 80_000)
  })

  it("respecte une base HT", () => {
    assert.equal(withholdingOn({ ...goods, base: "HT" }, { ttcMillimes: 1_190_000, htMillimes: 1_000_000 }), 10_000)
  })

  it("ignore une règle désactivée ou à 0 %", () => {
    assert.equal(withholdingOn({ ...goods, active: false }, { ttcMillimes: 5_000_000, htMillimes: 4_200_000 }), 0)
    assert.equal(withholdingOn({ ...goods, rateBp: 0 }, { ttcMillimes: 5_000_000, htMillimes: 4_200_000 }), 0)
  })
})

describe("retenue sur un règlement partiel", () => {
  it("prorata d'une tranche TTC", () => {
    assert.equal(withholdingOnSlice({ rateBp: 100, base: "TTC", invoiceTtcMillimes: 2_380_000, invoiceHtMillimes: 2_000_000 }, 1_190_000), 11_900)
  })

  it("prorata sur la part HT", () => {
    assert.equal(withholdingOnSlice({ rateBp: 150, base: "HT", invoiceTtcMillimes: 1_190_000, invoiceHtMillimes: 1_000_000 }, 1_190_000), 15_000)
  })

  it("numérote les certificats", () => {
    assert.equal(certificateNumber(2026, 42), "RS-2026-0042")
  })
})

it("retenue d’une vente : choix de la pièce, sinon fiche client", async () => {
  const { saleWithholding } = await import("./withholding")
  const rule = { rateBp: 100, thresholdMillimes: 1_000_000, base: "TTC", active: true }
  const big = { totalMillimes: 1_190_000, htMillimes: 1_000_000 }
  assert.equal(saleWithholding(rule, { ...big, withholdingBp: 100 }), 11_900)
  // Décochée à la saisie : rien.
  assert.equal(saleWithholding(rule, { ...big, withholdingBp: 0 }), 0)
  // Saisie ailleurs (pas de choix) : le barème s'applique dès le seuil.
  assert.equal(saleWithholding(rule, { ...big, withholdingBp: null }), 11_900)
  // Sous le seuil de 1 000 TND : rien, même cochée.
  assert.equal(saleWithholding(rule, { totalMillimes: 999_000, htMillimes: 839_496, withholdingBp: 100 }), 0)
  assert.equal(saleWithholding(undefined, { ...big, withholdingBp: 100 }), 0)
})
